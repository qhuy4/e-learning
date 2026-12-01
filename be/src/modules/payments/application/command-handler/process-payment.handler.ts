import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { BadRequestException, ForbiddenException, Inject, Logger, NotFoundException } from '@nestjs/common';

import { ProcessPaymentCommand } from '@/modules/payments/application/command/process-payment.command';
import { Payment } from '@/modules/payments/domain/entity/payment.entity';
import {
  PAYMENT_REPOSITORY,
  IPaymentRepository,
} from '@/modules/payments/domain/repository/payment.repository';
import { PaymentStatus } from '@/modules/payments/domain/enum/payment-status.enum';
import { PaymentGateway } from '@/modules/payments/domain/enum/payment-gateway.enum';
import { VnpayService } from '@/modules/payments/infrastructure/gateway/vnpay/vnpay.service';
import { StripeService } from '@/modules/payments/infrastructure/gateway/stripe/stripe.service';
import { ORDER_REPOSITORY, IOrderRepository } from '@/modules/orders/domain/repository/order.repository';
import { OrderStatus } from '@/modules/orders/domain/enum/order-status.enum';

@CommandHandler(ProcessPaymentCommand)
export class ProcessPaymentHandler
  implements ICommandHandler<ProcessPaymentCommand>
{
  private readonly logger = new Logger(ProcessPaymentHandler.name);

  constructor(
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: IPaymentRepository,
    private readonly vnpayService: VnpayService,
    private readonly stripeService: StripeService,
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
  ) {}

  private getGatewayService(gateway: PaymentGateway) {
    switch (gateway) {
      case PaymentGateway.STRIPE:
        return this.stripeService;
      case PaymentGateway.VNPAY:
        return this.vnpayService;
      default:
        throw new BadRequestException('Cổng thanh toán chưa được hỗ trợ.');
    }
  }

  async execute(command: ProcessPaymentCommand) {
    const { orderId, userId, gateway, description } = command.data;
    const order = await this.orderRepository.findById(orderId);
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng.');
    if (Number(order.userId) !== Number(userId)) throw new ForbiddenException('Bạn không có quyền thanh toán đơn hàng này.');
    if (order.status !== OrderStatus.PENDING || !Number.isFinite(order.total) || order.total <= 0) {
      throw new BadRequestException('Đơn hàng không ở trạng thái chờ thanh toán hợp lệ.');
    }
    const gatewayService = this.getGatewayService(gateway);
    const amount = order.total;
    const currency = order.currency;

    const payment = Payment.create({
      orderId,
      gateway,
      amount,
      currency,
    });

    const created = await this.paymentRepository.create(payment);

    try {
      const result = await gatewayService.createPaymentUrl({
        orderId,
        amount,
        currency,
        description,
      });

      created.transactionId = result.transactionId;
      created.updateStatus(PaymentStatus.PROCESSING);
      await this.paymentRepository.update(created);

      this.logger.log(
        `Payment ${created.id} created for order ${orderId}, gateway ${gateway}`,
      );

      return {
        id: created.id,
        orderId: created.orderId,
        gateway: created.gateway,
        amount: created.amount,
        currency: created.currency,
        status: created.status,
        transactionId: created.transactionId,
        paymentUrl: result.paymentUrl,
      };
    } catch (error) {
      created.markAsFailed({ error: (error as Error).message });
      await this.paymentRepository.update(created);
      this.logger.error(
        `Payment ${created.id} failed to create gateway URL: ${(error as Error).message}`,
      );
      throw error;
    }
  }
}
