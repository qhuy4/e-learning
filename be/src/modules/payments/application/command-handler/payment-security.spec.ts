import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ProcessPaymentHandler } from './process-payment.handler';
import { ProcessPaymentCallbackHandler } from './process-payment-callback.handler';
import { ProcessPaymentCommand } from '../command/process-payment.command';
import { ProcessPaymentCallbackCommand } from '../command/process-payment-callback.command';
import { PaymentGateway } from '../../domain/enum/payment-gateway.enum';
import { PaymentStatus } from '../../domain/enum/payment-status.enum';
import { OrderStatus } from '@/modules/orders/domain/enum/order-status.enum';

describe('payment amount and ownership checks', () => {
  const payments = { create: jest.fn(), update: jest.fn(), findByOrderId: jest.fn() };
  const orders = { findById: jest.fn(), updateStatus: jest.fn() };
  const enrollments = { existsActiveByUserAndCourse: jest.fn(), create: jest.fn() };
  const vnpay = { createPaymentUrl: jest.fn() };
  const handler = new ProcessPaymentHandler(payments as never, vnpay as never, {} as never, orders as never);
  const callback = new ProcessPaymentCallbackHandler(
    payments as never,
    orders as never,
    enrollments as never,
    { findOne: jest.fn().mockResolvedValue(null) } as never,
    { publish: jest.fn() } as never,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    orders.findById.mockResolvedValue({ id: 5, userId: 7, total: 250000, currency: 'VND', status: OrderStatus.PENDING, items: [] });
    payments.create.mockImplementation(async (payment) => { payment.id = 11; return payment; });
    payments.update.mockImplementation(async (payment) => payment);
    vnpay.createPaymentUrl.mockResolvedValue({ transactionId: 'tx', paymentUrl: 'https://example.invalid' });
  });

  it('charges the persisted order amount, not the amount sent by the caller', async () => {
    const data = { userId: 7, orderId: 5, gateway: PaymentGateway.VNPAY, amount: 1, currency: 'USD' };
    await handler.execute(new ProcessPaymentCommand(data));
    expect(vnpay.createPaymentUrl).toHaveBeenCalledWith(expect.objectContaining({ orderId: 5, amount: 250000, currency: 'VND' }));
  });

  it('rejects payment for another user and unsupported gateways', async () => {
    await expect(handler.execute(new ProcessPaymentCommand({ userId: 8, orderId: 5, gateway: PaymentGateway.VNPAY }))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(handler.execute(new ProcessPaymentCommand({ userId: 7, orderId: 5, gateway: PaymentGateway.MOMO }))).rejects.toBeInstanceOf(BadRequestException);
    expect(payments.create).not.toHaveBeenCalled();
  });

  it('rejects a callback whose amount or gateway differs from the persisted order', async () => {
    payments.findByOrderId.mockResolvedValue({ orderId: 5, amount: 250000, currency: 'VND', gateway: PaymentGateway.VNPAY, status: PaymentStatus.PROCESSING });
    const data = { orderId: 5, gateway: PaymentGateway.VNPAY, amount: 1, transactionId: 'x', status: 'success', rawResponse: {} };
    await expect(callback.execute(new ProcessPaymentCallbackCommand(data))).rejects.toBeInstanceOf(BadRequestException);
    await expect(callback.execute(new ProcessPaymentCallbackCommand({ ...data, amount: 250000, gateway: PaymentGateway.STRIPE }))).rejects.toBeInstanceOf(BadRequestException);
    expect(payments.update).not.toHaveBeenCalled();
    expect(orders.updateStatus).not.toHaveBeenCalled();
  });

  it('retries an interrupted order update when an authenticated callback is repeated', async () => {
    const completed = { id: 11, orderId: 5, amount: 250000, currency: 'VND', gateway: PaymentGateway.VNPAY, status: PaymentStatus.COMPLETED };
    payments.findByOrderId.mockResolvedValue(completed);
    await callback.execute(new ProcessPaymentCallbackCommand({ orderId: 5, gateway: PaymentGateway.VNPAY, amount: 250000, transactionId: 'tx', status: 'success', rawResponse: {} }));
    expect(orders.updateStatus).toHaveBeenCalledWith(5, OrderStatus.PAID);
    expect(payments.update).not.toHaveBeenCalled();
  });
});
