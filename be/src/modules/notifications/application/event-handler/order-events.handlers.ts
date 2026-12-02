import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import { PaymentCancelledEvent } from '@/modules/payments/application/event/payment-cancelled.event';
import { OrderStatusChangedEvent } from '@/modules/orders/application/event/order-status-changed.event';
import { OrderStatus } from '@/modules/orders/domain/enum/order-status.enum';

@EventsHandler(PaymentCancelledEvent)
export class PaymentCancelledNotificationHandler
  implements IEventHandler<PaymentCancelledEvent>
{
  constructor(private readonly notifications: NotificationService) {}

  async handle(e: PaymentCancelledEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.userId,
      type: NotificationType.PAYMENT_CANCELLED,
      title: 'Thanh toán đã bị huỷ',
      body: `Giao dịch cho đơn hàng #${e.orderId} (${e.amount.toLocaleString('vi-VN')} ${e.currency}) đã bị huỷ. Bạn có thể thanh toán lại.`,
      actionUrl: `/courses`,
      entityType: 'order',
      entityId: e.orderId,
      data: {
        orderId: e.orderId,
        paymentId: e.paymentId,
        amount: e.amount,
        currency: e.currency,
      },
    });
  }
}

@EventsHandler(OrderStatusChangedEvent)
export class OrderStatusChangedNotificationHandler
  implements IEventHandler<OrderStatusChangedEvent>
{
  constructor(private readonly notifications: NotificationService) {}

  async handle(e: OrderStatusChangedEvent): Promise<void> {
    // PAID / REFUNDED đã có notification riêng của luồng thanh toán.
    if (e.toStatus !== OrderStatus.CANCELLED) return;

    await this.notifications.notify({
      userId: e.userId,
      type: NotificationType.ORDER_CANCELLED,
      title: 'Đơn hàng đã bị huỷ',
      body: `Đơn hàng #${e.orderId} của bạn đã bị huỷ. Nếu bạn đã thanh toán, hãy liên hệ bộ phận hỗ trợ.`,
      actionUrl: `/my-courses`,
      entityType: 'order',
      entityId: e.orderId,
      data: {
        orderId: e.orderId,
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
        amount: e.amount,
        currency: e.currency,
      },
    });
  }
}
