import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { CheckoutTransaction } from '@/common/database/checkout-transaction';
import { grantCheckoutEnrollment } from '@/modules/enrollments/infrastructure/repository/checkout-enrollment';
import { EnrollmentCreatedEvent } from '@/modules/enrollments/application/event/enrollment-created.event';
import { PaymentSucceededEvent } from '@/modules/payments/application/event/payment-succeeded.event';
import { PaymentFailedEvent } from '@/modules/payments/application/event/payment-failed.event';
import { Order } from '@/modules/orders/domain/entity/order.entity';
import { OrderStatus } from '@/modules/orders/domain/enum/order-status.enum';
import {
  ORDER_REPOSITORY,
  IOrderRepository,
} from '@/modules/orders/domain/repository/order.repository';
import { ProcessPaymentCallbackCommand } from '../command/process-payment-callback.command';
import { PaymentStatus } from '../../domain/enum/payment-status.enum';
import { PaymentGateway } from '../../domain/enum/payment-gateway.enum';
import {
  PAYMENT_REPOSITORY,
  IPaymentRepository,
} from '../../domain/repository/payment.repository';

export type SettlementResult =
  | { outcome: 'processed' | 'duplicate'; status: PaymentStatus }
  | { outcome: 'not-found' | 'invalid-amount' | 'conflict' };

@CommandHandler(ProcessPaymentCallbackCommand)
export class ProcessPaymentCallbackHandler implements ICommandHandler<ProcessPaymentCallbackCommand> {
  constructor(
    @Inject(PAYMENT_REPOSITORY) private readonly payments: IPaymentRepository,
    @Inject(ORDER_REPOSITORY) private readonly orders: IOrderRepository,
    private readonly checkout: CheckoutTransaction,
    private readonly eventBus: EventBus,
  ) {}

  async execute({
    data,
  }: ProcessPaymentCallbackCommand): Promise<SettlementResult> {
    // Gom event lại và chỉ publish sau khi transaction commit, tránh handler
    // đọc phải dữ liệu chưa commit trong lúc xử lý callback.
    const events: Array<() => unknown> = [];

    const result = await this.checkout.run(
      async (manager): Promise<SettlementResult> => {
      const {
        orderId,
        paymentId,
        gateway,
        amount,
        status,
        transactionId,
        rawResponse,
      } = data;
      if (!Number.isSafeInteger(orderId) || orderId <= 0)
        return { outcome: 'not-found' };
      await manager.query('SELECT id FROM orders WHERE id=$1 FOR UPDATE', [
        orderId,
      ]);
      const order = await this.orders.findById(orderId);
      let id = paymentId;
      if (!id) {
        // Legacy VNPay used order ID as the provider reference. Stripe has its own session ID.
        const [legacy] = await manager.query(
          `SELECT id FROM payments WHERE order_id=$1 AND gateway=$2 AND
           (transaction_id=$3 OR ($2='VNPAY' AND vnpay_reference IS NULL))
           ORDER BY (transaction_id=$3) DESC NULLS LAST, id DESC LIMIT 1`,
          [orderId, gateway, transactionId],
        );
        id = legacy?.id;
      }
      if (!order || !id) return { outcome: 'not-found' };
      const payment = await this.payments.findById(Number(id));
      if (
        !payment ||
        Number(payment.orderId) !== orderId ||
        payment.gateway !== gateway
      )
        return { outcome: 'not-found' };

      const reference = rawResponse.vnp_TxnRef;
      if (
        gateway === PaymentGateway.VNPAY &&
        paymentId &&
        typeof reference === 'string' &&
        reference !== String(orderId)
      ) {
        const [stored] = await manager.query(
          'SELECT vnpay_reference FROM payments WHERE id=$1',
          [id],
        );
        if (stored?.vnpay_reference !== reference) {
          return { outcome: 'not-found' };
        }
      }

      if (
        !Number.isFinite(amount) ||
        amount <= 0 ||
        payment.amount !== amount ||
        order.total !== amount ||
        payment.currency !== order.currency
      ) {
        return { outcome: 'invalid-amount' };
      }
      if (status !== 'success') {
        if (
          payment.status !== PaymentStatus.PENDING &&
          payment.status !== PaymentStatus.PROCESSING
        ) {
          return { outcome: 'duplicate', status: payment.status };
        }
        if (
          gateway === PaymentGateway.VNPAY &&
          rawResponse.vnp_TransactionStatus !== '02'
        ) {
          return { outcome: 'conflict' };
        }
        payment.markAsFailed(rawResponse);
        await this.payments.update(payment);
        await this.clearReconciliation(manager, id);
        events.push(() =>
          this.eventBus.publish(
            new PaymentFailedEvent(
              Number(order.userId),
              orderId,
              Number(order.total ?? 0),
              order.currency ?? 'VND',
              status,
            ),
          ),
        );
        return { outcome: 'processed', status: payment.status };
      }

      if (!transactionId || transactionId === '0')
        return { outcome: 'conflict' };
      await manager.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
        [`checkout:${gateway}:${transactionId}`],
      );
      const [other] = await manager.query(
        `SELECT id FROM payments WHERE gateway=$1 AND transaction_id=$2 AND status IN ('3','6') AND id<>$3 LIMIT 1`,
        [gateway, transactionId, id],
      );
      if (other) return { outcome: 'conflict' };
      const settled = payment.status === PaymentStatus.COMPLETED;
      if (settled && payment.transactionId !== transactionId)
        return { outcome: 'conflict' };
      if (
        (!settled && order.status !== OrderStatus.PENDING) ||
        (settled &&
          order.status !== OrderStatus.PENDING &&
          order.status !== OrderStatus.PAID) ||
        payment.status === PaymentStatus.REFUNDED ||
        payment.status === PaymentStatus.CANCELLED
      ) {
        return { outcome: 'conflict' };
      }

      if (!settled) {
        payment.markAsCompleted(transactionId, rawResponse);
        await this.payments.update(payment);
      }
      if (!settled || order.status === OrderStatus.PENDING) {
        await this.fulfillOrder(
          manager,
          order,
          orderId,
          payment.paidAt ?? new Date(),
          // Chỉ thông báo enrollment khi đây là lần xử lý đầu tiên.
          settled ? null : events,
        );
      }
      await this.clearReconciliation(manager, id);
      if (!settled) {
        events.push(() =>
          this.eventBus.publish(
            new PaymentSucceededEvent(
              Number(order.userId),
              orderId,
              Number(order.total ?? 0),
              order.currency ?? 'VND',
            ),
          ),
        );
      }
      return {
        outcome: settled ? 'duplicate' : 'processed',
        status: PaymentStatus.COMPLETED,
      };
    });

    await Promise.allSettled(
      events.map(async (emit) => {
        await emit();
      }),
    );

    return result;
  }

  private async clearReconciliation(manager: EntityManager, id: number) {
    await manager.query(
      'UPDATE payments SET reconcile_after=NULL WHERE id=$1',
      [id],
    );
  }

  private async fulfillOrder(
    manager: EntityManager,
    order: Order,
    orderId: number,
    paidAt: Date,
    events: Array<() => unknown> | null,
  ) {
    const items = [...(order.items ?? [])].sort(
      (a, b) => a.courseId - b.courseId,
    );
    if (!items.length) throw new Error(`Paid order ${orderId} has no items`);
    for (const item of items) {
      const [existing] = await manager.query(
        `SELECT 1 FROM enrollments
         WHERE user_id=$1 AND course_id=$2 AND status IN (1,2) AND deleted_at IS NULL
         LIMIT 1`,
        [order.userId, item.courseId],
      );
      await grantCheckoutEnrollment(
        manager,
        order.userId,
        item.courseId,
        item.finalPrice,
        order.currency,
      );
      if (events && !existing) {
        const [course] = await manager.query(
          'SELECT title FROM courses WHERE id=$1 LIMIT 1',
          [item.courseId],
        );
        events.push(() =>
          this.eventBus.publish(
            new EnrollmentCreatedEvent(
              Number(order.userId),
              Number(item.courseId),
              course?.title ?? null,
            ),
          ),
        );
      }
    }
    // Only newly inserted splits contribute to the instructor balances.
    await manager.query(
      `WITH eligible AS (
         SELECT oi.*, COALESCE((SELECT revenue_share_pct FROM instructor_profiles
           WHERE user_id=oi.instructor_id ORDER BY id LIMIT 1), 70) AS share
         FROM order_items oi WHERE oi.order_id=$1
       ), inserted AS (
         INSERT INTO revenue_splits (
           order_item_id, instructor_id, course_id, gross_amount, platform_fee_pct, platform_fee_amount,
           instructor_share_pct, instructor_amount, coupon_discount, payout_status, created_at, updated_at
         )
         SELECT id, instructor_id, course_id, final_price, 100-share,
           final_price-ROUND(final_price*share/100, 2), share, ROUND(final_price*share/100, 2),
           discount_amount, 'pending', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP FROM eligible
         ON CONFLICT (order_item_id) DO NOTHING RETURNING instructor_id, instructor_amount
       ), totals AS (
         SELECT instructor_id, SUM(instructor_amount) AS amount FROM inserted GROUP BY instructor_id
       )
       UPDATE instructor_profiles p SET total_earned=COALESCE(p.total_earned,0)+t.amount,
         pending_payout=COALESCE(p.pending_payout,0)+t.amount, updated_at=CURRENT_TIMESTAMP
       FROM totals t WHERE p.user_id=t.instructor_id`,
      [orderId],
    );
    await manager.query(
      'UPDATE orders SET status=$2, paid_at=COALESCE(paid_at,$3), updated_at=CURRENT_TIMESTAMP WHERE id=$1',
      [orderId, OrderStatus.PAID, paidAt],
    );
  }
}
