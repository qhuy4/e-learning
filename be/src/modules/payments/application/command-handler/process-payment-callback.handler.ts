import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { BadRequestException, Inject, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { ProcessPaymentCallbackCommand } from '@/modules/payments/application/command/process-payment-callback.command';
import {
  PAYMENT_REPOSITORY,
  IPaymentRepository,
} from '@/modules/payments/domain/repository/payment.repository';
import { PaymentStatus } from '@/modules/payments/domain/enum/payment-status.enum';

import { ORDER_REPOSITORY, IOrderRepository } from '@/modules/orders/domain/repository/order.repository';
import { OrderStatus } from '@/modules/orders/domain/enum/order-status.enum';

import { ENROLLMENT_REPOSITORY, IEnrollmentRepository } from '@/modules/enrollments/domain/repository/enrollment.repository';
import { Enrollment } from '@/modules/enrollments/domain/entity/enrollment.entity';
import { EnrollmentStatus } from '@/modules/enrollments/domain/enum/enrollment-status.enum';
import { PaymentSucceededEvent } from '@/modules/payments/application/event/payment-succeeded.event';
import { PaymentFailedEvent } from '@/modules/payments/application/event/payment-failed.event';
import { EnrollmentCreatedEvent } from '@/modules/enrollments/application/event/enrollment-created.event';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';

@CommandHandler(ProcessPaymentCallbackCommand)
export class ProcessPaymentCallbackHandler
  implements ICommandHandler<ProcessPaymentCallbackCommand>
{
  private readonly logger = new Logger(ProcessPaymentCallbackHandler.name);

  constructor(
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: IPaymentRepository,

    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,

    @Inject(ENROLLMENT_REPOSITORY)
    private readonly enrollmentRepository: IEnrollmentRepository,

    @InjectRepository(CourseOrmEntity)
    private readonly courseRepo: Repository<CourseOrmEntity>,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: ProcessPaymentCallbackCommand) {
    const { transactionId, orderId, gateway, amount, status, rawResponse } = command.data;

    const payment = await this.paymentRepository.findByOrderId(orderId);

    if (!payment) {
      this.logger.warn(
        `Callback for unknown order ${orderId}, transaction ${transactionId}`,
      );
      return null;
    }

    const order = await this.orderRepository.findById(orderId);
    if (!order || payment.gateway !== gateway || !Number.isFinite(amount) || amount <= 0 ||
        Number(payment.amount) !== amount || Number(order.total) !== amount ||
        payment.currency !== order.currency) {
      throw new BadRequestException('Thông tin thanh toán không khớp với đơn hàng.');
    }
    if (payment.status === PaymentStatus.COMPLETED &&
        (order.status === OrderStatus.PENDING || order.status === OrderStatus.PAID)) {
      this.logger.warn(
        `Payment ${payment.id} already completed; reconciling order if needed`,
      );
      // Retry a previously interrupted order/enrollment update without charging again.
      if (status === 'success') await this.handlePaymentSuccess(orderId);
      return payment;
    }

    if (order.status !== OrderStatus.PENDING ||
        ![PaymentStatus.PENDING, PaymentStatus.PROCESSING].includes(payment.status)) {
      throw new BadRequestException('Trạng thái thanh toán không hợp lệ.');
    }

    if (status === 'success') {
      payment.markAsCompleted(transactionId, rawResponse);
    } else {
      payment.markAsFailed(rawResponse);
    }

    const updated = await this.paymentRepository.update(payment);

    this.logger.log(
      `Payment ${updated.id} updated to ${updated.status} via callback`,
    );

    if (status === 'success') {
      await this.handlePaymentSuccess(orderId);
      this.eventBus.publish(
        new PaymentSucceededEvent(
          Number(order.userId),
          orderId,
          Number(order.total ?? 0),
          order.currency ?? 'VND',
        ),
      );
    } else {
      this.eventBus.publish(
        new PaymentFailedEvent(
          Number(order.userId),
          orderId,
          Number(order.total ?? 0),
          order.currency ?? 'VND',
          status,
        ),
      );
    }

    return updated;
  }

  private async handlePaymentSuccess(orderId: number): Promise<void> {
    try {
      await this.orderRepository.updateStatus(orderId, OrderStatus.PAID);
      this.logger.log(`Order ${orderId} updated to PAID`);

      const order = await this.orderRepository.findById(orderId);
      if (order?.items) {
        for (const item of order.items) {
          const exists = await this.enrollmentRepository.existsActiveByUserAndCourse(
            order.userId,
            item.courseId,
          );

          if (!exists) {
            const enrollment = Enrollment.restore({
              id: 0,
              userId: order.userId,
              courseId: item.courseId,
              status: EnrollmentStatus.ACTIVE,
              progress: 0,
              pricePaid: item.finalPrice,
              currency: order.currency,
              completedAt: null,
              lastAccessedAt: null,
              expiresAt: null,
              enrolledAt: new Date(),
              createdAt: new Date(),
              updatedAt: null,
            });

            await this.enrollmentRepository.create(enrollment);
            this.logger.log(
              `Enrollment created: user ${order.userId}, course ${item.courseId}`,
            );

            // Thông báo chỉ là phụ -> không được làm gián đoạn việc tạo
            // enrollment của các item còn lại trong đơn.
            try {
              const course = await this.courseRepo.findOne({
                where: { id: String(item.courseId) },
              });
              this.eventBus.publish(
                new EnrollmentCreatedEvent(
                  Number(order.userId),
                  Number(item.courseId),
                  course?.title ?? null,
                ),
              );
            } catch (error) {
              this.logger.warn(
                `EnrollmentCreatedEvent skipped for order ${orderId}, course ${item.courseId}: ${(error as Error).message}`,
              );
            }
          }
        }
      }
    } catch (error) {
      this.logger.error(
        `Failed to process payment success for order ${orderId}: ${(error as Error).message}`,
      );
    }
  }
}
