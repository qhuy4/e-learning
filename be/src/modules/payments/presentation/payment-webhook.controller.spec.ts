import { BadRequestException } from '@nestjs/common';
import { PaymentWebhookController } from './payment-webhook.controller';
import { PaymentStatus } from '../domain/enum/payment-status.enum';
import { PaymentGateway } from '../domain/enum/payment-gateway.enum';

describe('PaymentWebhookController VNPay', () => {
  const bus = { execute: jest.fn() };
  const vnpay = { verifyCallback: jest.fn() };
  const controller = new PaymentWebhookController(bus as never, {} as never, vnpay as never);
  const res = { redirect: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
  beforeEach(() => { jest.clearAllMocks(); });

  it('never dispatches an unauthenticated callback', async () => {
    vnpay.verifyCallback.mockResolvedValue({ verified: false, orderId: 1, amount: 100, status: 'failed' });
    await expect(controller.handleVnpayCallback({ query: { vnp_ResponseCode: '00' } } as never, res as never)).rejects.toBeInstanceOf(BadRequestException);
    expect(bus.execute).not.toHaveBeenCalled();
  });

  it('dispatches only verified data and redirects with the persisted result', async () => {
    vnpay.verifyCallback.mockResolvedValue({ verified: true, orderId: 7, amount: 200, transactionId: 'tx', status: 'success', rawResponse: {} });
    bus.execute.mockResolvedValue({ status: PaymentStatus.COMPLETED });
    await controller.handleVnpayCallback({ query: { vnp_ResponseCode: '00' } } as never, res as never);
    expect(bus.execute).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ orderId: 7, amount: 200, gateway: PaymentGateway.VNPAY }) }));
    expect(res.redirect).toHaveBeenCalledWith(expect.stringContaining('orderId=7&status=success'));
  });
});
