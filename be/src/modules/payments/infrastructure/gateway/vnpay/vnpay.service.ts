import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { assertVnpayPaymentAmount } from '@/common/pricing/vnd-pricing';

import {
  PaymentGatewayService,
  CreatePaymentInput,
  CreatePaymentOutput,
  RefundPaymentInput,
  RefundPaymentOutput,
  VerifyCallbackInput,
  VerifyCallbackOutput,
} from '@/modules/payments/domain/gateway/payment-gateway.interface';

const COURSE_PAYMENT_REFERENCE = /^C([1-9]\d*)P([1-9]\d*)(?:S([a-f0-9]{32}))?$/;

@Injectable()
export class VnpayService implements PaymentGatewayService {
  private readonly logger = new Logger(VnpayService.name);

  private readonly tmnCode: string;
  private readonly hashSecret: string;
  private readonly payUrl: string;
  private readonly returnUrl: string;
  private readonly queryUrl: string | undefined;

  constructor(private readonly configService: ConfigService) {
    this.tmnCode = this.configService.get<string>('VNP_TMN_CODE', '');
    this.hashSecret = this.configService.get<string>('VNP_HASH_SECRET', '');
    this.payUrl = this.configService.get<string>(
      'VNP_URL',
      'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
    );
    this.returnUrl = this.configService.get<string>('VNP_RETURN_URL', '');
    this.queryUrl = this.configService.get<string>('VNP_QUERY_URL') ||
      (new URL(this.payUrl).hostname === 'sandbox.vnpayment.vn'
        ? 'https://sandbox.vnpayment.vn/merchant_webapi/api/transaction'
        : undefined);
  }

  canSettleLocalSandboxReturn(): boolean {
    const environment = this.configService.get<string>('NODE_ENV');
    if (environment && environment !== 'development' && environment !== 'test') {
      return false;
    }
    const gateway = new URL(this.payUrl);
    if (!URL.canParse(this.returnUrl)) return false;
    const callback = new URL(this.returnUrl);
    return (
      gateway.origin === 'https://sandbox.vnpayment.vn' &&
      ['http:', 'https:'].includes(callback.protocol) &&
      ['localhost', '127.0.0.1', '[::1]'].includes(callback.hostname)
    );
  }

  private isHostedSandboxReturnEnabled(): boolean {
    if (
      this.configService.get<string>('VNP_SANDBOX_HOSTED_RETURN_ENABLED') !== 'true' ||
      new URL(this.payUrl).origin !== 'https://sandbox.vnpayment.vn' ||
      !URL.canParse(this.returnUrl)
    ) {
      return false;
    }
    const callback = new URL(this.returnUrl);
    return callback.protocol === 'https:' && callback.pathname === '/payments/webhook/vnpay';
  }

  createCoursePaymentReference(orderId: number, paymentId: number): string {
    const reference = `C${orderId}P${paymentId}`;
    if (!this.isHostedSandboxReturnEnabled()) return reference;
    return `${reference}S${crypto.randomUUID().replace(/-/g, '')}`;
  }

  canSettleCourseSandboxReturn(reference: unknown): boolean {
    if (typeof reference !== 'string') return false;
    const match = COURSE_PAYMENT_REFERENCE.exec(reference);
    if (!match) return false;
    return match[3]
      ? this.isHostedSandboxReturnEnabled()
      : this.canSettleLocalSandboxReturn();
  }

  createPaymentUrl(input: CreatePaymentInput): Promise<CreatePaymentOutput> {
    assertVnpayPaymentAmount(input.amount);
    const returnUrl = input.returnUrl ?? this.returnUrl;
    if (!this.tmnCode || !this.hashSecret || !returnUrl) {
      throw new Error(
        'VNPAY is not configured: set VNP_TMN_CODE, VNP_HASH_SECRET and VNP_RETURN_URL in environment',
      );
    }

    const now = input.createdAt ?? new Date();
    const createDate = this.formatDate(now);
    const expireDate = this.formatDate(new Date(now.getTime() + 15 * 60 * 1000));

    const params: Record<string, string> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: this.tmnCode,
      vnp_Locale: 'vn',
      vnp_CurrCode: input.currency,
      vnp_TxnRef: input.reference ?? input.orderId.toString(),
      vnp_OrderInfo: input.description ?? `Thanh toan don hang ${input.orderId}`,
      vnp_OrderType: 'other',
      vnp_Amount: Math.round(input.amount * 100).toString(),
      vnp_ReturnUrl: returnUrl,
      vnp_IpAddr: '127.0.0.1',
      vnp_CreateDate: createDate,
      vnp_ExpireDate: expireDate,
    };

    const signData = this.getSortedQueryString(params);
    const hmac = crypto.createHmac('sha512', this.hashSecret);
    const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

    const paymentUrl = `${this.payUrl}?${signData}&vnp_SecureHash=${signed}`;

    this.logger.log(`VNPAY URL created for order ${input.orderId}`);

    return Promise.resolve({
      paymentUrl,
      transactionId: `VNP_${input.orderId}_${now.getTime()}`,
    });
  }

  refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const params: Record<string, string> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'refund',
      vnp_TmnCode: this.tmnCode,
      vnp_TransactionNo: input.transactionId,
      vnp_Amount: Math.round(input.amount * 100).toString(),
      vnp_OrderInfo: input.reason ?? 'Hoan tien',
      vnp_TransactionType: '02',
      vnp_CreateDate: this.formatDate(new Date()),
      vnp_IpAddr: '127.0.0.1',
    };

    const signData = this.getSortedQueryString(params);
    const hmac = crypto.createHmac('sha512', this.hashSecret);
    const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

    return Promise.resolve({
      success: true,
      refundTransactionId: `VNP_REF_${input.transactionId}_${Date.now()}`,
      rawResponse: { ...params, vnp_SecureHash: signed },
    });
  }

  verifyCallback(input: VerifyCallbackInput): Promise<VerifyCallbackOutput> {
    const { query } = input;

    const secureHash = query.vnp_SecureHash;
    const params = { ...query };
    delete params.vnp_SecureHash;
    delete params.vnp_SecureHashType;

    const signData = this.getSortedQueryString(params);
    const hmac = crypto.createHmac('sha512', this.hashSecret);
    const checkSum = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

    const hashValid = typeof secureHash === 'string' && /^[a-f\d]{128}$/i.test(secureHash) &&
      crypto.timingSafeEqual(Buffer.from(secureHash, 'hex'), Buffer.from(checkSum, 'hex'));
    if (!this.hashSecret || !this.tmnCode || query.vnp_TmnCode !== this.tmnCode || !hashValid) {
      this.logger.warn('VNPay callback checksum mismatch');
      return Promise.resolve({
        verified: false,
        transactionId: query.vnp_TransactionNo ?? '',
        orderId: Number(query.vnp_TxnRef),
        amount: Number(query.vnp_Amount) / 100,
        status: 'failed',
        rawResponse: query,
      });
    }

    return Promise.resolve(this.paymentResult(query));
  }

  async queryTransaction(reference: string, transactionDate: string): Promise<VerifyCallbackOutput | 'not-found' | null> {
    if (!this.queryUrl || !this.tmnCode || !this.hashSecret) throw new Error('VNPay QueryDR chưa được cấu hình.');
    const payload = {
      vnp_RequestId: crypto.randomUUID().replace(/-/g, ''),
      vnp_Version: '2.1.0',
      vnp_Command: 'querydr',
      vnp_TmnCode: this.tmnCode,
      vnp_TxnRef: reference,
      vnp_TransactionDate: transactionDate,
      vnp_CreateDate: this.formatDate(new Date()),
      vnp_IpAddr: this.configService.get<string>('VNP_QUERY_IP', '127.0.0.1'),
      vnp_OrderInfo: `Query transaction ${reference}`,
    };
    const response = await fetch(this.queryUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, vnp_SecureHash: this.sign(Object.values(payload).join('|')) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`VNPay QueryDR HTTP ${response.status}`);
    const result = await response.json() as Record<string, string>;
    const fields = [
      'ResponseId', 'Command', 'ResponseCode', 'Message', 'TmnCode', 'TxnRef', 'Amount', 'BankCode',
      'PayDate', 'TransactionNo', 'TransactionType', 'TransactionStatus', 'OrderInfo', 'PromotionCode', 'PromotionAmount',
    ];
    const signature = result.vnp_SecureHash;
    const expected = this.sign(fields.map((field) => result[`vnp_${field}`] ?? '').join('|'));
    if (result.vnp_ResponseCode === '99' && signature === undefined) {
      throw new Error('VNPay QueryDR trả mã 99 mà không có chữ ký.');
    }
    if (typeof signature !== 'string' || !/^[a-f\d]{128}$/i.test(signature) ||
        !crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex')) ||
        result.vnp_Command !== 'querydr' || result.vnp_TmnCode !== this.tmnCode ||
        result.vnp_TxnRef !== reference) {
      throw new Error('Không xác thực được phản hồi VNPay QueryDR.');
    }
    if (result.vnp_ResponseCode === '91') return 'not-found';
    // Leave indeterminate states for another check instead of issuing another checkout.
    if (result.vnp_ResponseCode !== '00' || result.vnp_TransactionType !== '01' ||
        !['00', '02'].includes(result.vnp_TransactionStatus)) return null;
    return this.paymentResult(result);
  }

  private sign(input: string): string {
    return crypto.createHmac('sha512', this.hashSecret).update(input, 'utf8').digest('hex');
  }

  private paymentResult(response: Record<string, string>): VerifyCallbackOutput {
    const reference = response.vnp_TxnRef ?? '';
    const match = COURSE_PAYMENT_REFERENCE.exec(reference);
    const booking = /^B([1-9]\d*)$/.exec(reference);
    const legacyId = /^[1-9]\d*$/.test(reference) ? Number(reference) : 0;
    const legacyBooking = /^Thanh toan buoi hoc #\d+$/.test(response.vnp_OrderInfo ?? '');
    const amount = response.vnp_Amount ?? '';
    return {
      verified: true,
      orderId: match ? Number(match[1]) : legacyBooking ? 0 : legacyId,
      paymentId: match ? Number(match[2]) : undefined,
      bookingPaymentId: booking ? Number(booking[1]) : legacyBooking ? legacyId : undefined,
      transactionId: response.vnp_TransactionNo ?? '',
      amount: /^\d+$/.test(amount) && Number.isSafeInteger(Number(amount)) ? Number(amount) / 100 : 0,
      status: response.vnp_ResponseCode === '00' && response.vnp_TransactionStatus === '00' ? 'success' : 'failed',
      rawResponse: response,
    };
  }

  private getSortedQueryString(params: Record<string, string>): string {
    return Object.keys(params)
      .sort()
      .map((key) => `${key}=${this.phpUrlEncode(params[key])}`)
      .join('&');
  }

  private phpUrlEncode(str: string): string {
    return encodeURIComponent(str)
      .replace(/%20/g, '+')
      .replace(/%2D/g, '-')
      .replace(/%5F/g, '_')
      .replace(/%2E/g, '.')
      .replace(/%7E/g, '~');
  }

  private formatDate(date: Date): string {
    return new Date(date.getTime() + 7 * 60 * 60_000).toISOString().slice(0, 19).replace(/\D/g, '');
  }
}
