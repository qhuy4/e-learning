import { BadRequestException } from '@nestjs/common';
import { PaymentWebhookController } from './payment-webhook.controller';
import { PaymentGateway } from '../domain/enum/payment-gateway.enum';

describe('PaymentWebhookController VNPay', () => {
  const bus = { execute: jest.fn() };
  const vnpay = { verifyCallback: jest.fn() };
  const bookings = { settleVnpay: jest.fn() };
  const controller = new PaymentWebhookController(bus as never, {} as never, vnpay as never, bookings as never);
  const res = { redirect: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
  beforeEach(() => { jest.clearAllMocks(); });

  it('never dispatches an unauthenticated callback', async () => {
    vnpay.verifyCallback.mockResolvedValue({ verified: false, orderId: 1, amount: 100, status: 'failed' });
    await expect(controller.handleVnpayCallback({ query: { vnp_ResponseCode: '00' } } as never, res as never)).rejects.toBeInstanceOf(BadRequestException);
    expect(bus.execute).not.toHaveBeenCalled();
  });

  it('routes a signed booking IPN to booking settlement and acknowledges a duplicate', async () => {
    const verification = { verified: true, bookingPaymentId: 9, orderId: 0, amount: 200,
      transactionId: 'tx', status: 'success', rawResponse: { vnp_TxnRef: 'B9' } };
    vnpay.verifyCallback.mockResolvedValue(verification);
    bookings.settleVnpay.mockResolvedValueOnce('processed').mockResolvedValueOnce('duplicate');
    const req = { query: {} } as never;
    await controller.handleVnpayIpn(req, res as never);
    await controller.handleVnpayIpn(req, res as never);
    expect(bookings.settleVnpay).toHaveBeenCalledWith(9, verification);
    expect(res.json.mock.calls.map(([reply]) => reply.RspCode)).toEqual(['00', '02']);
    expect(bus.execute).not.toHaveBeenCalled();
  });

  it('uses the return URL for display and dispatches only verified IPN data', async () => {
    vnpay.verifyCallback.mockResolvedValue({ verified: true, orderId: 7, amount: 200, transactionId: 'tx', status: 'success', rawResponse: {} });
    bus.execute.mockResolvedValue({ outcome: 'processed' });
    await controller.handleVnpayCallback({ query: { vnp_ResponseCode: '00' } } as never, res as never);
    expect(bus.execute).not.toHaveBeenCalled();
    await controller.handleVnpayIpn({ query: { vnp_ResponseCode: '00' } } as never, res as never);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ RspCode: '00' }));
    expect(bus.execute).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ orderId: 7, amount: 200, gateway: PaymentGateway.VNPAY }) }));
    expect(res.redirect).toHaveBeenCalledWith(expect.stringContaining('orderId=7'));
  });

  it('asks VNPay to retry after a database failure and acknowledges a settled duplicate', async () => {
    vnpay.verifyCallback.mockResolvedValue({ verified: true, orderId: 7, amount: 200, transactionId: 'tx', status: 'success' });
    bus.execute.mockRejectedValueOnce(new Error('database unavailable')).mockResolvedValueOnce({ outcome: 'duplicate' });
    const req = { query: {} } as never;
    await controller.handleVnpayIpn(req, res as never);
    await controller.handleVnpayIpn(req, res as never);
    expect(res.json.mock.calls.map(([reply]) => reply.RspCode)).toEqual(['99', '02']);
  });
});
