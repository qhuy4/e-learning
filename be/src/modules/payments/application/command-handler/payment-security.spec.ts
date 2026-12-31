import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ProcessPaymentHandler } from './process-payment.handler';
import { ProcessPaymentCallbackHandler } from './process-payment-callback.handler';
import { ProcessPaymentCommand } from '../command/process-payment.command';
import { ProcessPaymentCallbackCommand } from '../command/process-payment-callback.command';
import { PaymentGateway } from '../../domain/enum/payment-gateway.enum';
import { PaymentStatus } from '../../domain/enum/payment-status.enum';
import { OrderStatus } from '@/modules/orders/domain/enum/order-status.enum';

describe('payment amount and ownership checks', () => {
  const payments = { create: jest.fn(), update: jest.fn(), findById: jest.fn() };
  const orders = { findById: jest.fn(), updateStatus: jest.fn() };
  const manager = { query: jest.fn() };
  const checkout = { run: (work) => work(manager), once: (_m, _o, _u, _k, _p, work) => work() };
  const vnpay = {
    createPaymentUrl: jest.fn(),
    canSettleLocalSandboxReturn: () => false,
    createCoursePaymentReference: (orderId: number, paymentId: number) => `C${orderId}P${paymentId}`,
  };
  const handler = new ProcessPaymentHandler(payments as never, vnpay as never, {} as never, orders as never, checkout as never);
  const callback = new ProcessPaymentCallbackHandler(
    payments as never,
    orders as never,
    checkout as never,
    { publish: jest.fn() } as never,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    manager.query.mockResolvedValue([]);
    orders.findById.mockResolvedValue({ id: 5, userId: 7, total: 250000, currency: 'VND', status: OrderStatus.PENDING, items: [] });
    payments.create.mockImplementation(async (payment) => { payment.id = 11; return payment; });
    payments.update.mockImplementation(async (payment) => payment);
    vnpay.createPaymentUrl.mockResolvedValue({ transactionId: 'tx', paymentUrl: 'https://example.invalid' });
  });

  it('charges the persisted order amount, not the amount sent by the caller', async () => {
    const data = { userId: 7, orderId: 5, paymentId: 11, gateway: PaymentGateway.VNPAY, amount: 1, currency: 'USD' };
    await handler.execute(new ProcessPaymentCommand(data));
    expect(vnpay.createPaymentUrl).toHaveBeenCalledWith(expect.objectContaining({ orderId: 5, amount: 250000, currency: 'VND' }));
  });

  it.each([1, 9_999])('rejects a persisted VNPay total of %i before creating a payment', async (total) => {
    orders.findById.mockResolvedValue({ userId: 7, total, status: OrderStatus.PENDING });
    await expect(handler.execute(new ProcessPaymentCommand({
      userId: 7, orderId: 5, gateway: PaymentGateway.VNPAY,
    }))).rejects.toThrow('10.000 ₫');
    expect(payments.create).not.toHaveBeenCalled();
    expect(vnpay.createPaymentUrl).not.toHaveBeenCalled();
  });

  it('accepts the exact 10,000 VND VNPay minimum', async () => {
    orders.findById.mockResolvedValue({ userId: 7, total: 10_000, currency: 'VND', status: OrderStatus.PENDING });
    await handler.execute(new ProcessPaymentCommand({ userId: 7, orderId: 5, gateway: PaymentGateway.VNPAY }));
    expect(vnpay.createPaymentUrl).toHaveBeenCalledWith(expect.objectContaining({ amount: 10_000 }));
  });

  it('rejects payment for another user and unsupported gateways', async () => {
    await expect(handler.execute(new ProcessPaymentCommand({ userId: 8, orderId: 5, gateway: PaymentGateway.VNPAY }))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(handler.execute(new ProcessPaymentCommand({ userId: 7, orderId: 5, gateway: PaymentGateway.MOMO }))).rejects.toBeInstanceOf(BadRequestException);
    expect(payments.create).not.toHaveBeenCalled();
  });

  it('rejects a callback whose amount or gateway differs from the persisted order', async () => {
    payments.findById.mockResolvedValue({ orderId: 5, amount: 250000, currency: 'VND', gateway: PaymentGateway.VNPAY, status: PaymentStatus.PROCESSING });
    const data = { orderId: 5, paymentId: 11, gateway: PaymentGateway.VNPAY, amount: 1, transactionId: 'x', status: 'success', rawResponse: {} };
    await expect(callback.execute(new ProcessPaymentCallbackCommand(data))).resolves.toEqual({ outcome: 'invalid-amount' });
    await expect(callback.execute(new ProcessPaymentCallbackCommand({ ...data, amount: 250000, gateway: PaymentGateway.STRIPE }))).resolves.toEqual({ outcome: 'not-found' });
    expect(payments.update).not.toHaveBeenCalled();
    expect(orders.updateStatus).not.toHaveBeenCalled();
  });

  it('retries an interrupted order update when an authenticated callback is repeated', async () => {
    const completed = { id: 11, orderId: 5, amount: 250000, currency: 'VND', gateway: PaymentGateway.VNPAY, status: PaymentStatus.COMPLETED };
    payments.findById.mockResolvedValue({ ...completed, transactionId: 'tx' });
    orders.findById.mockResolvedValue({ id: 5, userId: 7, total: 250000, currency: 'VND', status: OrderStatus.PENDING, items: [{courseId: 9, finalPrice: 250000}] });
    await callback.execute(new ProcessPaymentCallbackCommand({ orderId: 5, paymentId: 11, gateway: PaymentGateway.VNPAY, amount: 250000, transactionId: 'tx', status: 'success', rawResponse: {} }));
    expect(manager.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE orders SET'), [5, OrderStatus.PAID, expect.any(Date)]);
    expect(payments.update).not.toHaveBeenCalled();
  });

  it('propagates an order reconciliation failure so the callback is not acknowledged as successful', async () => {
    payments.findById.mockResolvedValue({ id: 11, orderId: 5, amount: 250000, currency: 'VND', gateway: PaymentGateway.VNPAY, status: PaymentStatus.COMPLETED, transactionId: 'tx' });
    orders.findById.mockRejectedValue(new Error('database unavailable'));
    await expect(callback.execute(new ProcessPaymentCallbackCommand({ orderId: 5, paymentId: 11, gateway: PaymentGateway.VNPAY, amount: 250000, transactionId: 'tx', status: 'success', rawResponse: {} }))).rejects.toThrow('database unavailable');
  });
});
