import { BadRequestException, Inject, NotFoundException } from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RetryPaymentCommand } from '../command/retry-payment.command';
import { ProcessPaymentCommand } from '../command/process-payment.command';
import {
  PAYMENT_REPOSITORY,
  IPaymentRepository,
} from '../../domain/repository/payment.repository';
import { PaymentStatus } from '../../domain/enum/payment-status.enum';
import {
  ORDER_REPOSITORY,
  IOrderRepository,
} from '@/modules/orders/domain/repository/order.repository';

@CommandHandler(RetryPaymentCommand)
export class RetryPaymentHandler implements ICommandHandler<RetryPaymentCommand> {
  constructor(
    @Inject(PAYMENT_REPOSITORY) private readonly payments: IPaymentRepository,
    @Inject(ORDER_REPOSITORY) private readonly orders: IOrderRepository,
    private readonly commands: CommandBus,
  ) {}

  async execute({ data }: RetryPaymentCommand) {
    const previous = await this.payments.findById(data.paymentId);
    if (!previous) throw new NotFoundException('Không tìm thấy giao dịch.');
    if (
      ![PaymentStatus.FAILED, PaymentStatus.CANCELLED].includes(previous.status)
    ) {
      throw new BadRequestException('Giao dịch chưa đủ điều kiện thử lại.');
    }
    const order = await this.orders.findById(previous.orderId);
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng.');
    return this.commands.execute(
      new ProcessPaymentCommand({
        orderId: previous.orderId,
        userId: order.userId,
        gateway: data.gateway ?? previous.gateway,
      }),
    );
  }
}
