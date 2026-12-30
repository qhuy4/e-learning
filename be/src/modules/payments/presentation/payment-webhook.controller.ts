import {
  BadRequestException,
  Controller,
  Get,
  Logger,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { Request, Response } from 'express';

import { ProcessPaymentCallbackCommand } from '../application/command/process-payment-callback.command';
import type { SettlementResult } from '../application/command-handler/process-payment-callback.handler';
import { PaymentGateway } from '../domain/enum/payment-gateway.enum';
import type { VerifyCallbackOutput } from '../domain/gateway/payment-gateway.interface';
import { StripeService } from '../infrastructure/gateway/stripe/stripe.service';
import { VnpayService } from '../infrastructure/gateway/vnpay/vnpay.service';
import { BookingCheckoutService } from '@/modules/bookings/application/booking-checkout.service';

const IPN_REPLIES = {
  processed: ['00', 'Confirm Success'],
  duplicate: ['02', 'Order already confirmed'],
  'not-found': ['01', 'Order not found'],
  'invalid-amount': ['04', 'Invalid amount'],
  conflict: ['99', 'Transaction requires reconciliation'],
} as const;

@Controller('payments/webhook')
export class PaymentWebhookController {
  private readonly logger = new Logger(PaymentWebhookController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly stripeService: StripeService,
    private readonly vnpayService: VnpayService,
    private readonly bookingCheckout: BookingCheckoutService,
  ) {}

  @Get('vnpay')
  async handleVnpayCallback(@Req() req: Request, @Res() res: Response) {
    const verification = await this.verifyVnpay(req);
    if (!verification?.verified)
      throw new BadRequestException('Không thể xác thực kết quả thanh toán.');
    // A signed browser return can settle course checkouts in enabled sandbox flows.
    if (
      verification.paymentId !== undefined &&
      (verification.status === 'success' || verification.rawResponse.vnp_TransactionStatus === '02') &&
      this.vnpayService.canSettleCourseSandboxReturn(verification.rawResponse.vnp_TxnRef)
    ) {
      try {
        const result = await this.settle(PaymentGateway.VNPAY, verification);
        if (result.outcome !== 'processed' && result.outcome !== 'duplicate') {
          this.logger.warn(
            `VNPay sandbox order ${verification.orderId}: ${result.outcome}`,
          );
        }
      } catch (error) {
        this.logger.error(
          `VNPay sandbox order ${verification.orderId} settlement failed`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
    const query = new URLSearchParams({
      orderId: String(verification.orderId),
    });
    return res.redirect(
      `${process.env.CLIENT_URL ?? 'http://localhost:5173'}/payment/result?${query.toString()}`,
    );
  }

  @Get('vnpay/ipn')
  async handleVnpayIpn(@Req() req: Request, @Res() res: Response) {
    try {
      const verification = await this.verifyVnpay(req, true);
      if (!verification?.verified)
        return res.json({ RspCode: '97', Message: 'Invalid signature' });
      const outcome = verification.bookingPaymentId
        ? await this.bookingCheckout.settleVnpay(
            verification.bookingPaymentId,
            verification,
          )
        : (await this.settle(PaymentGateway.VNPAY, verification)).outcome;
      const [RspCode, Message] = IPN_REPLIES[outcome];
      if (outcome === 'conflict')
        this.logger.warn(
          `VNPay reference ${verification.rawResponse.vnp_TxnRef} requires reconciliation`,
        );
      return res.json({ RspCode, Message });
    } catch (error) {
      this.logger.error(
        'VNPay IPN transaction failed',
        error instanceof Error ? error.stack : undefined,
      );
      return res.json({ RspCode: '99', Message: 'Temporary processing error' });
    }
  }

  private async verifyVnpay(req: Request, acceptBooking = false) {
    if (Object.values(req.query).some((value) => typeof value !== 'string'))
      return null;
    const result = await this.vnpayService.verifyCallback({
      query: req.query as Record<string, string>,
    });
    if (result.bookingPaymentId !== undefined) {
      return acceptBooking &&
        Number.isSafeInteger(result.bookingPaymentId) &&
        result.bookingPaymentId > 0
        ? result
        : null;
    }
    return Number.isSafeInteger(result.orderId) &&
      result.orderId > 0 &&
      (result.paymentId === undefined || Number.isSafeInteger(result.paymentId))
      ? result
      : null;
  }

  private settle(
    gateway: PaymentGateway,
    result: VerifyCallbackOutput,
  ): Promise<SettlementResult> {
    return this.commandBus.execute(
      new ProcessPaymentCallbackCommand({
        gateway,
        paymentId: result.paymentId,
        transactionId: result.transactionId,
        orderId: result.orderId,
        amount: result.amount,
        status: result.status,
        rawResponse: result.rawResponse,
      }),
    );
  }

  @Post('stripe')
  async handleStripeCallback(@Req() req: Request, @Res() res: Response) {
    const verification = await this.stripeService.verifyCallback({
      query: {
        'stripe-signature': req.headers['stripe-signature'] as string,
        rawBody: req['rawBody']?.toString() ?? JSON.stringify(req.body),
      },
    });
    if (!verification.verified)
      throw new BadRequestException('Chữ ký Stripe không hợp lệ.');
    if (verification.status === 'success') {
      const result = await this.settle(PaymentGateway.STRIPE, verification);
      if (result.outcome !== 'processed' && result.outcome !== 'duplicate') {
        throw new BadRequestException('Không thể đối chiếu giao dịch Stripe.');
      }
    }
    return res.json({ received: true });
  }
}
