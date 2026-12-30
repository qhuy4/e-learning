import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { CheckoutTransaction } from '@/common/database/checkout-transaction';
import { assertVnpayPaymentAmount } from '@/common/pricing/vnd-pricing';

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
import {
  ORDER_REPOSITORY,
  IOrderRepository,
} from '@/modules/orders/domain/repository/order.repository';
import { OrderStatus } from '@/modules/orders/domain/enum/order-status.enum';

@CommandHandler(ProcessPaymentCommand)
export class ProcessPaymentHandler implements ICommandHandler<ProcessPaymentCommand> {
  constructor(
    @Inject(PAYMENT_REPOSITORY)
    private readonly paymentRepository: IPaymentRepository,
    private readonly vnpayService: VnpayService,
    private readonly stripeService: StripeService,
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
    private readonly checkout: CheckoutTransaction,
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
    const { orderId, userId, gateway, description, idempotencyKey } =
      command.data;
    return this.checkout.run(async (manager) => {
      await manager.query(
        'SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE',
        [userId],
      );
      await manager.query('SELECT id FROM orders WHERE id=$1 FOR UPDATE', [
        orderId,
      ]);
      const order = await this.orderRepository.findById(orderId);
      if (!order) throw new NotFoundException('Không tìm thấy đơn hàng.');
      if (Number(order.userId) !== Number(userId))
        throw new ForbiddenException(
          'Bạn không có quyền thanh toán đơn hàng này.',
        );
      if (order.status === OrderStatus.PENDING) {
        if (gateway === PaymentGateway.VNPAY) assertVnpayPaymentAmount(order.total);
        const courses = await manager.query(
          `SELECT c.status, c.deleted_at FROM courses c JOIN order_items oi ON oi.course_id=c.id
           WHERE oi.order_id=$1 ORDER BY c.id FOR SHARE OF c`, [orderId],
        );
        if (courses.some((course) => Number(course.status) !== CourseStatus.PUBLISHED || course.deleted_at))
          throw new ConflictException('Đơn hàng có khóa học không còn mở bán.');
      }
      const gatewayService = this.getGatewayService(gateway);
      const result = await this.checkout.once(
        manager,
        'payment',
        userId,
        idempotencyKey,
        [orderId, gateway, description ?? null],
        async () => {
          if (order.status === OrderStatus.PAID)
            return { orderId, status: PaymentStatus.COMPLETED };
          if (
            order.status !== OrderStatus.PENDING ||
            !Number.isFinite(order.total) ||
            order.total <= 0
          ) {
            throw new BadRequestException(
              'Đơn hàng không ở trạng thái chờ thanh toán hợp lệ.',
            );
          }
          const [active] = await manager.query(
            `SELECT id, gateway, checkout_url FROM payments WHERE order_id=$1 AND status IN ('1','2','3') ORDER BY status='3' DESC, id DESC LIMIT 1`,
            [orderId],
          );
          if (active) {
            if (active.gateway !== gateway || !active.checkout_url) {
              throw new ConflictException(
                'Đơn hàng đang có giao dịch cần xác nhận.',
              );
            }
            return {
              id: Number(active.id),
              orderId,
              paymentUrl: active.checkout_url,
            };
          }

          const [blocked] = await manager.query(
            `SELECT 1 FROM order_items current_item WHERE current_item.order_id=$1 AND (
               EXISTS (SELECT 1 FROM enrollments e WHERE e.user_id=$2 AND e.course_id=current_item.course_id
                 AND e.status IN (1,2) AND e.deleted_at IS NULL)
               OR EXISTS (SELECT 1 FROM order_items other_item JOIN orders o ON o.id=other_item.order_id
                 JOIN payments p ON p.order_id=o.id
                 WHERE o.user_id=$2 AND o.id<>$1 AND other_item.course_id=current_item.course_id
                   AND o.status IN ('1','3') AND p.status IN ('1','2','3')
                   -- Ignore the legacy local revenue fixtures, which were seeded without enrollments.
                   AND NOT ($3 AND o.status='3' AND p.status='3' AND p.gateway='VNPAY'
                     AND o.order_code LIKE 'TEST-INS1-%'
                     AND p.transaction_id IS NOT DISTINCT FROM ('TEST-INS1-PAY-' || o.id::text)))
             ) LIMIT 1`,
            [orderId, userId, gateway === PaymentGateway.VNPAY && this.vnpayService.canSettleLocalSandboxReturn()],
          );
          if (blocked)
            throw new ConflictException(
              'Khóa học đã được mua hoặc đang có giao dịch cần xác nhận.',
            );

          const amount = order.total;
          const currency = order.currency;
          const isVnpay = gateway === PaymentGateway.VNPAY;
          const created = await this.paymentRepository.create(
            Payment.create({ orderId, gateway, amount, currency }),
          );
          if (created.id === null) {
            throw new Error('Không lấy được mã giao dịch vừa tạo.');
          }
          const reference = isVnpay
            ? this.vnpayService.createCoursePaymentReference(orderId, created.id)
            : undefined;
          const checkoutDate = new Date();
          const stripeKey =
            idempotencyKey &&
            createHash('sha256')
              .update(JSON.stringify([userId, orderId, idempotencyKey]))
              .digest('hex');
          const gatewayResult = await gatewayService.createPaymentUrl({
            orderId,
            amount,
            currency,
            description,
            reference,
            createdAt: checkoutDate,
            idempotencyKey: stripeKey,
          });
          created.transactionId = gatewayResult.transactionId;
          created.updateStatus(PaymentStatus.PROCESSING);
          await this.paymentRepository.update(created);
          const url = new URL(gatewayResult.paymentUrl);
          const transactionDate = reference
            ? url.searchParams.get('vnp_CreateDate')
            : null;
          const expiresAt = isVnpay
            ? new Date(checkoutDate.getTime() + 15 * 60_000)
            : null;
          await manager.query(
            `UPDATE payments SET checkout_url=$2, checkout_expires_at=$3, vnpay_reference=$4,
              vnpay_created_date=$5, reconcile_after=$6 WHERE id=$1`,
            [
              created.id,
              gatewayResult.paymentUrl,
              expiresAt,
              reference ?? null,
              transactionDate,
              transactionDate
                ? new Date(checkoutDate.getTime() + 2 * 60_000)
                : null,
            ],
          );
          return {
            id: created.id,
            orderId,
            gateway,
            amount,
            currency,
            status: created.status,
            transactionId: created.transactionId,
            paymentUrl: gatewayResult.paymentUrl,
          };
        },
      );

      if (order.status === OrderStatus.PAID)
        return { orderId, status: PaymentStatus.COMPLETED };
      const [current] = result.id
        ? await manager.query(
            'SELECT status, checkout_expires_at FROM payments WHERE id=$1',
            [result.id],
          )
        : [];
      const terminal =
        current && Number(current.status) >= PaymentStatus.COMPLETED;
      const expired =
        current?.checkout_expires_at &&
        new Date(current.checkout_expires_at).getTime() <= Date.now();
      if (terminal || expired) {
        return {
          id: result.id,
          orderId,
          status: Number(current.status),
          paymentUrl: null,
          awaitingConfirmation:
            !terminal || Number(current.status) === PaymentStatus.COMPLETED,
        };
      }
      return result;
    });
  }
}
