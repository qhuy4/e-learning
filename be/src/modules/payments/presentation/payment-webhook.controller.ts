import { BadRequestException, Controller, Get, Post, Req, Res } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { Request, Response } from 'express';

import { ProcessPaymentCallbackCommand } from '@/modules/payments/application/command/process-payment-callback.command';
import { PaymentGateway } from '@/modules/payments/domain/enum/payment-gateway.enum';
import { PaymentStatus } from '@/modules/payments/domain/enum/payment-status.enum';
import { StripeService } from '@/modules/payments/infrastructure/gateway/stripe/stripe.service';
import { VnpayService } from '@/modules/payments/infrastructure/gateway/vnpay/vnpay.service';

@Controller('payments/webhook')
export class PaymentWebhookController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly stripeService: StripeService,
    private readonly vnpayService: VnpayService,
  ) {}

  @Get('vnpay')
  async handleVnpayCallback(@Req() req: Request, @Res() res: Response) {
    if (Object.values(req.query).some((value) => typeof value !== 'string')) {
      throw new BadRequestException('Dữ liệu thanh toán không hợp lệ.');
    }
    const verification = await this.vnpayService.verifyCallback({
      query: req.query as Record<string, string>,
    });
    if (!verification.verified || !Number.isSafeInteger(verification.orderId) || verification.orderId <= 0 ||
        !Number.isFinite(verification.amount) || verification.amount <= 0 ||
        (verification.status === 'success' && !verification.transactionId)) {
      throw new BadRequestException('Không thể xác thực kết quả thanh toán.');
    }
    const result = await this.commandBus.execute(
      new ProcessPaymentCallbackCommand({
        gateway: PaymentGateway.VNPAY,
        transactionId: verification.transactionId,
        orderId: verification.orderId,
        amount: verification.amount,
        status: verification.status,
        rawResponse: verification.rawResponse,
      }),
    );

    if (result) {
      const query = new URLSearchParams({ orderId: String(verification.orderId), status: result.status === PaymentStatus.COMPLETED ? 'success' : 'failed' });
      return res.redirect(
        `${process.env.CLIENT_URL ?? 'http://localhost:5173'}/payment/result?${query.toString()}`,
      );
    }

    return res.status(400).json({ message: 'Invalid callback' });
  }

  @Post('stripe')
  async handleStripeCallback(@Req() req: Request, @Res() res: Response) {
    const verification = await this.stripeService.verifyCallback({
      query: {
        'stripe-signature': req.headers['stripe-signature'] as string,
        rawBody: req['rawBody']?.toString() ?? JSON.stringify(req.body),
      },
    });

    if (verification.status === 'success') {
      await this.commandBus.execute(
        new ProcessPaymentCallbackCommand({
          gateway: PaymentGateway.STRIPE,
          transactionId: verification.transactionId,
          orderId: verification.orderId,
          amount: verification.amount,
          status: verification.status,
          rawResponse: verification.rawResponse,
        }),
      );
    }

    return res.json({ received: true });
  }
}
