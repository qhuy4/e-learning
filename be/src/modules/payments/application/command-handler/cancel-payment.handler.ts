import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { Inject, HttpStatus } from '@nestjs/common';

import { CancelPaymentCommand } from '@/modules/payments/application/command/cancel-payment.command';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import {
  PAYMENT_REPOSITORY,
  IPaymentRepository,
} from '@/modules/payments/domain/repository/payment.repository';
import {
  ORDER_REPOSITORY,
  IOrderRepository,
} from '@/modules/orders/domain/repository/order.repository';
import { PaymentStatus } from '@/modules/payments/domain/enum/payment-status.enum';
import { PaymentCancelledEvent } from '@/modules/payments/application/event/payment-cancelled.event';

@CommandHandler(CancelPaymentCommand)
export class CancelPaymentHandler
  implements ICommandHandler<CancelPaymentCommand>
{
  constructor(
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: IPaymentRepository,

    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,

    private readonly eventBus: EventBus,
  ) {}

  async execute(command: CancelPaymentCommand) {
    const payment = await this.paymentRepository.findById(command.id);

    if (!payment) {
      throw new AppException(ErrorCode.PAYMENT_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    if (payment.status === PaymentStatus.COMPLETED) {
      throw new AppException(ErrorCode.PAYMENT_CANNOT_CANCEL, HttpStatus.NOT_FOUND);
    }

    payment.updateStatus(PaymentStatus.CANCELLED);

    const updated = await this.paymentRepository.update(payment);

    const order = await this.orderRepository.findById(updated.orderId);
    if (order?.userId) {
      this.eventBus.publish(
        new PaymentCancelledEvent(
          Number(order.userId),
          Number(updated.orderId),
          Number(updated.id),
          Number(updated.amount ?? 0),
          updated.currency ?? 'VND',
        ),
      );
    }

    return {
      id: updated.id,
      orderId: updated.orderId,
      gateway: updated.gateway,
      amount: updated.amount,
      currency: updated.currency,
      status: updated.status,
    };
  }
}
