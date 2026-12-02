import { createHmac } from 'crypto';
import { VnpayService } from './vnpay.service';

describe('VNPay callback verification', () => {
  const secret = 'test-only-signature-secret';
  const config = { get: (key: string, fallback?: string) => ({ VNP_HASH_SECRET: secret, VNP_TMN_CODE: 'TEST1234' } as Record<string, string>)[key] ?? fallback };
  const service = new VnpayService(config as never);
  const signed = (params: Record<string, string>) => {
    const data = Object.keys(params).sort().map((key) => `${key}=${encodeURIComponent(params[key]).replace(/%20/g, '+')}`).join('&');
    return { ...params, vnp_SecureHash: createHmac('sha512', secret).update(data).digest('hex') };
  };

  it('accepts a valid signature and rejects a changed amount', async () => {
    const query = signed({ vnp_TmnCode: 'TEST1234', vnp_TxnRef: '15', vnp_Amount: '25000000', vnp_ResponseCode: '00', vnp_TransactionStatus: '00' });
    await expect(service.verifyCallback({ query })).resolves.toMatchObject({ verified: true, status: 'success', amount: 250000, orderId: 15 });
    await expect(service.verifyCallback({ query: { ...query, vnp_Amount: '100' } })).resolves.toMatchObject({ verified: false, status: 'failed' });
  });

  it('rejects a validly signed response addressed to a different merchant', async () => {
    const query = signed({ vnp_TmnCode: 'OTHER', vnp_TxnRef: '15', vnp_Amount: '25000000', vnp_ResponseCode: '00' });
    await expect(service.verifyCallback({ query })).resolves.toMatchObject({ verified: false });
  });
});
