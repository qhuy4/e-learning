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

  it.each([
    ['development', 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html', 'http://localhost:3001/payments/webhook/vnpay', true],
    ['production', 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html', 'http://localhost:3001/payments/webhook/vnpay', false],
    ['development', 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html', 'https://app.example.invalid/payments/webhook/vnpay', false],
    ['development', 'https://pay.vnpay.vn/paymentv2/vpcpay.html', 'http://localhost:3001/payments/webhook/vnpay', false],
  ])('limits settlement by browser return to local sandbox (%s, %s, %s)', (environment, gateway, callback, expected) => {
    const localConfig = {
      get: (key: string, fallback?: string) => ({
        NODE_ENV: environment,
        VNP_URL: gateway,
        VNP_RETURN_URL: callback,
      } as Record<string, string>)[key] ?? fallback,
    };
    expect(new VnpayService(localConfig as never).canSettleLocalSandboxReturn()).toBe(expected);
  });

  it.each([
    ['https://sandbox.vnpayment.vn/paymentv2/vpcpay.html', 'https://api.example.invalid/payments/webhook/vnpay', 'true', true],
    ['https://sandbox.vnpayment.vn/paymentv2/vpcpay.html', 'https://api.example.invalid/payments/webhook/vnpay', 'false', false],
    ['https://sandbox.vnpayment.vn/paymentv2/vpcpay.html', 'http://api.example.invalid/payments/webhook/vnpay', 'true', false],
    ['https://sandbox.vnpayment.vn/paymentv2/vpcpay.html', 'https://api.example.invalid/payments/webhook/vnpay/ipn', 'true', false],
    ['https://pay.vnpay.vn/paymentv2/vpcpay.html', 'https://api.example.invalid/payments/webhook/vnpay', 'true', false],
  ])('requires explicit opt-in and an HTTPS course return for hosted sandbox (%s, %s, %s)', (gateway, callback, enabled, expected) => {
    const hostedConfig = {
      get: (key: string, fallback?: string) => ({
        NODE_ENV: 'production',
        VNP_URL: gateway,
        VNP_RETURN_URL: callback,
        VNP_SANDBOX_HOSTED_RETURN_ENABLED: enabled,
      } as Record<string, string>)[key] ?? fallback,
    };
    const hosted = new VnpayService(hostedConfig as never);
    const reference = hosted.createCoursePaymentReference(5, 11);
    expect(reference).toMatch(expected ? /^C5P11S[a-f0-9]{32}$/ : /^C5P11$/);
    expect(hosted.canSettleCourseSandboxReturn(reference)).toBe(expected);
    expect(hosted.canSettleCourseSandboxReturn('C5P11')).toBe(false);
  });

  it('accepts a valid signature and rejects a changed amount', async () => {
    const query = signed({ vnp_TmnCode: 'TEST1234', vnp_TxnRef: '15', vnp_Amount: '25000000', vnp_ResponseCode: '00', vnp_TransactionStatus: '00' });
    await expect(service.verifyCallback({ query })).resolves.toMatchObject({ verified: true, status: 'success', amount: 250000, orderId: 15 });
    await expect(service.verifyCallback({ query: { ...query, vnp_Amount: '100' } })).resolves.toMatchObject({ verified: false, status: 'failed' });
  });

  it('rejects a validly signed response addressed to a different merchant', async () => {
    const query = signed({ vnp_TmnCode: 'OTHER', vnp_TxnRef: '15', vnp_Amount: '25000000', vnp_ResponseCode: '00' });
    await expect(service.verifyCallback({ query })).resolves.toMatchObject({ verified: false });
  });

  it('classifies a signed booking reference separately from course orders', async () => {
    const query = signed({ vnp_TmnCode: 'TEST1234', vnp_TxnRef: 'B17', vnp_Amount: '25000000',
      vnp_ResponseCode: '00', vnp_TransactionStatus: '00', vnp_TransactionNo: '123' });
    await expect(service.verifyCallback({ query })).resolves.toMatchObject({
      verified: true, bookingPaymentId: 17, orderId: 0, status: 'success',
    });
  });

  it('rejects unsigned QueryDR errors instead of treating them as an absent payment', async () => {
    const http = jest.spyOn(global, 'fetch').mockImplementationOnce(async () =>
      new Response(JSON.stringify({ vnp_ResponseCode: '99', vnp_Message: 'Unexpected error' })),
    );
    try {
      await expect(service.queryTransaction('B17', '20261202191800')).rejects.toThrow('mã 99');
    } finally {
      http.mockRestore();
    }
  });

  it('verifies the QueryDR response signature and binds the result to the requested reference', async () => {
    const params = {
      vnp_ResponseId: '1', vnp_Command: 'querydr', vnp_ResponseCode: '00', vnp_Message: 'OK',
      vnp_TmnCode: 'TEST1234', vnp_TxnRef: 'C15P21', vnp_Amount: '25000000', vnp_BankCode: 'NCB',
      vnp_PayDate: '20261202191900', vnp_TransactionNo: '123', vnp_TransactionType: '01',
      vnp_TransactionStatus: '00', vnp_OrderInfo: 'Course', vnp_PromotionCode: '', vnp_PromotionAmount: '',
    };
    const fixture = { ...params, vnp_SecureHash: createHmac('sha512', secret).update(Object.values(params).join('|')).digest('hex') };
    const http = jest.spyOn(global, 'fetch').mockImplementation(async (_url, request) => {
      const { vnp_SecureHash, ...body } = JSON.parse(String(request?.body));
      expect(body.vnp_TransactionDate).toBe('20261202191800');
      expect(vnp_SecureHash).toBe(createHmac('sha512', secret).update(Object.values(body).join('|')).digest('hex'));
      return new Response(JSON.stringify(fixture));
    });
    try {
      await expect(service.queryTransaction('C15P21', '20261202191800')).resolves.toMatchObject({
        orderId: 15, paymentId: 21, transactionId: '123', status: 'success', amount: 250000,
      });
      await expect(service.queryTransaction('C15P22', '20261202191800')).rejects.toThrow('QueryDR');
      fixture.vnp_Amount = '1';
      await expect(service.queryTransaction('C15P21', '20261202191800')).rejects.toThrow('QueryDR');
    } finally {
      http.mockRestore();
    }
  });
});
