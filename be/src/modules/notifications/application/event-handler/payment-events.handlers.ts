import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { NotificationService } from '../notification.service';
import { NotificationMailService } from '../mail/notification-mail.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import { PaymentSucceededEvent } from '@/modules/payments/application/event/payment-succeeded.event';
import { PaymentFailedEvent } from '@/modules/payments/application/event/payment-failed.event';
import { OrderRefundedEvent } from '@/modules/payments/application/event/order-refunded.event';

@EventsHandler(PaymentSucceededEvent)
export class PaymentSucceededNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: PaymentSucceededEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.userId,
      type: NotificationType.PAYMENT_SUCCEEDED,
      title: 'Thanh toán thành công',
      body: `Đơn hàng #${e.orderId} của bạn đã được thanh toán ${e.amount.toLocaleString('vi-VN')} ${e.currency}.`,
      actionUrl: `/orders/${e.orderId}`,
      entityType: 'order',
      entityId: e.orderId,
      data: { orderId: e.orderId, amount: e.amount, currency: e.currency },
    });
  }
}

@EventsHandler(PaymentFailedEvent)
export class PaymentFailedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: PaymentFailedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.userId,
      type: NotificationType.PAYMENT_FAILED,
      title: 'Thanh toán thất bại',
      body: `Đơn hàng #${e.orderId} chưa được thanh toán thành công. Bạn có thể thử lại.`,
      actionUrl: `/orders/${e.orderId}`,
      entityType: 'order',
      entityId: e.orderId,
      data: { orderId: e.orderId, amount: e.amount, currency: e.currency },
    });
  }
}

@EventsHandler(OrderRefundedEvent)
export class OrderRefundedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: OrderRefundedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.userId,
      type: NotificationType.ORDER_REFUNDED,
      title: 'Đơn hàng đã được hoàn tiền',
      body: `Đơn hàng #${e.orderId} đã được hoàn ${e.amount.toLocaleString('vi-VN')} ${e.currency}.`,
      actionUrl: `/orders/${e.orderId}`,
      entityType: 'order',
      entityId: e.orderId,
      data: { orderId: e.orderId, amount: e.amount, currency: e.currency },
    });
  }
}

// ---------- MAIL ----------

@EventsHandler(PaymentSucceededEvent)
export class PaymentSucceededMailHandler {
  constructor(
    private readonly mail: NotificationMailService,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
  ) {}
  async handle(e: PaymentSucceededEvent): Promise<void> {
    const u = await this.userRepo.findOne({ where: { id: e.userId } });
    if (!u?.email) return;
    const base = process.env.FRONTEND_CLIENT_URL ?? 'http://localhost:5173';
    await this.mail.sendPaymentSucceeded({
      recipientEmail: u.email,
      recipientName: u.name,
      orderId: e.orderId,
      amount: e.amount,
      currency: e.currency,
      orderUrl: `${base.replace(/\/$/, '')}/profile?tab=orders`,
    });
  }
}

@EventsHandler(OrderRefundedEvent)
export class OrderRefundedMailHandler {
  constructor(
    private readonly mail: NotificationMailService,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
  ) {}
  async handle(e: OrderRefundedEvent): Promise<void> {
    const u = await this.userRepo.findOne({ where: { id: e.userId } });
    if (!u?.email) return;
    const base = process.env.FRONTEND_CLIENT_URL ?? 'http://localhost:5173';
    await this.mail.sendOrderRefunded({
      recipientEmail: u.email,
      recipientName: u.name,
      orderId: e.orderId,
      amount: e.amount,
      currency: e.currency,
      orderUrl: `${base.replace(/\/$/, '')}/profile?tab=orders`,
    });
  }
}
