import { CheckoutTransaction } from '@/common/database/checkout-transaction';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CommandBus, CqrsModule } from '@nestjs/cqrs';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import request from 'supertest';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';
import { StudentOrdersController } from '@/modules/orders/presentation/student-orders.controller';
import { CreateOrderHandler } from '@/modules/orders/application/command-handler/create-order.handler';
import { ORDER_REPOSITORY } from '@/modules/orders/domain/repository/order.repository';
import { ENROLLMENT_REPOSITORY } from '@/modules/enrollments/domain/repository/enrollment.repository';
import { CouponRedemptionService } from '@/modules/coupons/application/coupon-redemption.service';
import { PaymentsController } from './payments.controller';
import { PaymentWebhookController } from './payment-webhook.controller';
import { BookingCheckoutService } from '@/modules/bookings/application/booking-checkout.service';
import { ProcessPaymentHandler } from '../application/command-handler/process-payment.handler';
import { ProcessPaymentCallbackHandler } from '../application/command-handler/process-payment-callback.handler';
import { PAYMENT_REPOSITORY } from '../domain/repository/payment.repository';
import { Payment } from '../domain/entity/payment.entity';
import { VnpayService } from '../infrastructure/gateway/vnpay/vnpay.service';
import { StripeService } from '../infrastructure/gateway/stripe/stripe.service';

describe.each([
  { environment: 'development', hosted: false, settlesOnReturn: true },
  { environment: 'production', hosted: false, settlesOnReturn: false },
  { environment: 'production', hosted: true, settlesOnReturn: true },
])('course checkout on HTTP routes ($environment, hosted sandbox: $hosted)', ({ environment, hosted, settlesOnReturn }) => {
  let app: INestApplication;
  let currentOrder: Record<string, any>;
  let currentPayment: Payment;
  let storedReference: string;
  const enrollment = { existsActiveByUserAndCourse: jest.fn().mockResolvedValue(false), create: jest.fn() };
  const orders = {
    create: jest.fn(async (order, items) => {
      currentOrder = { id: 5, userId: order.userId, total: order.total, subtotal: order.subtotal,
        status: order.status, currency: order.currency, items };
      return currentOrder;
    }),
    findById: jest.fn(async () => currentOrder),
    updateStatus: jest.fn(async (_id, status) => { currentOrder.status = status; return currentOrder; }),
  };
  const payments = {
    create: jest.fn(async (payment: Payment) => { payment.id = 11; currentPayment = payment; return payment; }),
    update: jest.fn(async (payment: Payment) => { currentPayment = payment; return payment; }),
    findById: jest.fn(async () => currentPayment),
  };
  const manager = { query: jest.fn(async (sql: string, parameters?: unknown[]) => {
    if (sql.includes('vnpay_reference=$4')) storedReference = String(parameters?.[3]);
    if (sql.includes('SELECT vnpay_reference')) return [{ vnpay_reference: storedReference }];
    if (sql.includes('UPDATE orders SET')) currentOrder.status = 3;
    if (sql.includes('INSERT INTO enrollments')) enrollment.create();
    return [];
  }) };
  const checkout = { run: (work) => work(manager), once: (_m, _o, _u, _k, _p, work) => work() };
  const secret = 'integration-test-only-secret';
  const config = { get: (key: string, fallback?: string) => ({
    NODE_ENV: environment,
    VNP_TMN_CODE: 'TEST1234', VNP_HASH_SECRET: secret,
    VNP_RETURN_URL: hosted
      ? 'https://api.example.invalid/payments/webhook/vnpay'
      : 'http://localhost/test-callback',
    VNP_SANDBOX_HOSTED_RETURN_ENABLED: String(hosted),
    VNP_URL: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
  } as Record<string, string>)[key] ?? fallback };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [CqrsModule],
      controllers: [StudentOrdersController, PaymentsController, PaymentWebhookController],
      providers: [CreateOrderHandler, ProcessPaymentHandler, ProcessPaymentCallbackHandler, VnpayService,
        { provide: CheckoutTransaction, useValue: checkout },
        { provide: ORDER_REPOSITORY, useValue: orders },
        { provide: ENROLLMENT_REPOSITORY, useValue: enrollment },
        { provide: PAYMENT_REPOSITORY, useValue: payments },
        { provide: getRepositoryToken(CourseOrmEntity), useValue: { find: jest.fn().mockResolvedValue([
          { id: '12', instructorId: '9', price: '250000', status: CourseStatus.PUBLISHED },
        ]), findOne: jest.fn().mockResolvedValue({ id: '12', title: 'TOEIC Listening & Reading' }) } },
        { provide: CouponRedemptionService, useValue: {} },
        { provide: ConfigService, useValue: config },
        { provide: StripeService, useValue: {} },
        { provide: BookingCheckoutService, useValue: {} },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: (context) => {
        const req = context.switchToHttp().getRequest();
        req.user = { id: Number(req.headers['x-test-user'] ?? 7), role: 3 };
        return true;
      } })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    expect(app.get(CommandBus)).toBeDefined();
  });
  afterAll(async () => { await app.close(); });

  it('ignores forged prices, denies another user, and confirms only a signed matching callback', async () => {
    const order = await request(app.getHttpServer()).post('/orders')
      .send({ items: [{ courseId: 12, instructorId: 100, unitPrice: 0, finalPrice: 0 }] }).expect(201);
    expect(order.body.total).toBe(250000);
    expect(orders.create).toHaveBeenCalledWith(expect.anything(), [
      { courseId: 12, instructorId: 9, unitPrice: 250000, finalPrice: 250000 },
    ]);
    expect(enrollment.create).not.toHaveBeenCalled();

    await request(app.getHttpServer()).post('/payments').set('x-test-user', '8')
      .send({ orderId: 5, gateway: 'VNPAY', amount: 1, currency: 'VND' }).expect(403);
    const payment = await request(app.getHttpServer()).post('/payments')
      .send({ orderId: 5, gateway: 'VNPAY', amount: 1, currency: 'VND' }).expect(201);
    expect(payment.body.amount).toBe(250000);

    const reference = new URL(payment.body.paymentUrl).searchParams.get('vnp_TxnRef');
    expect(reference).toMatch(hosted ? /^C5P11S[a-f0-9]{32}$/ : /^C5P11$/);
    const params: Record<string, string> = { vnp_TmnCode: 'TEST1234', vnp_TxnRef: reference!,
      vnp_Amount: '25000000', vnp_ResponseCode: '00', vnp_TransactionStatus: '00', vnp_TransactionNo: '42' };
    const sign = (fields: Record<string, string>) => {
      const raw = Object.keys(fields).sort().map((key) => `${key}=${encodeURIComponent(fields[key])}`).join('&');
      return { ...fields, vnp_SecureHash: createHmac('sha512', secret).update(raw).digest('hex') };
    };
    const query = sign(params);
    await request(app.getHttpServer()).get('/payments/webhook/vnpay').query({ ...query, vnp_Amount: '100' }).expect(400);
    await request(app.getHttpServer()).get('/payments/webhook/vnpay').query(sign({ ...params, vnp_Amount: '100' })).expect(302);
    if (hosted) {
      await request(app.getHttpServer()).get('/payments/webhook/vnpay')
        .query(sign({ ...params, vnp_TxnRef: 'C5P11' })).expect(302);
      await request(app.getHttpServer()).get('/payments/webhook/vnpay')
        .query(sign({ ...params, vnp_TxnRef: `C5P11S${'0'.repeat(32)}` })).expect(302);
      await request(app.getHttpServer()).get('/payments/webhook/vnpay/ipn')
        .query(sign({ ...params, vnp_TxnRef: 'C5P11' })).expect(200)
        .expect(({ body }) => expect(body.RspCode).toBe('01'));
    }
    await request(app.getHttpServer()).get('/payments/webhook/vnpay').query(sign({ ...params, vnp_TransactionStatus: '02' })).expect(302);
    expect(currentOrder.status).toBe(1);
    expect(enrollment.create).not.toHaveBeenCalled();
    await request(app.getHttpServer()).get('/payments/webhook/vnpay').query(query).expect(302);
    expect(currentOrder.status).toBe(settlesOnReturn ? 3 : 1);
    expect(enrollment.create).toHaveBeenCalledTimes(settlesOnReturn ? 1 : 0);
    await request(app.getHttpServer()).get('/payments/webhook/vnpay').query(query).expect(302);
    await request(app.getHttpServer()).get('/payments/webhook/vnpay/ipn').query(query).expect(200).expect(({ body }) => expect(body.RspCode).toBe(settlesOnReturn ? '02' : '00'));
    expect(currentOrder.status).toBe(3);
    expect(enrollment.create).toHaveBeenCalledTimes(1);
  });
});
