import { EventsHandler } from '@nestjs/cqrs';
import { PayoutStatus } from '@/modules/instructor-payouts/domain/enum/payout-status.enum';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import {
  PayoutCreatedEvent,
  PayoutStatusChangedEvent,
} from '@/modules/instructor-payouts/application/event/payout-events';

@EventsHandler(PayoutCreatedEvent)
export class PayoutCreatedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: PayoutCreatedEvent): Promise<void> {
    await this.notifications.notifyAdmins({
      type: NotificationType.PAYOUT_CREATED,
      title: 'Yêu cầu rút tiền mới',
      body: `Yêu cầu rút ${e.amount.toLocaleString('vi-VN')} ${e.currency} đang chờ duyệt.`,
      actionUrl: `/payout-requests/${e.payoutId}`,
      entityType: 'payout',
      entityId: e.payoutId,
      data: { payoutId: e.payoutId, amount: e.amount, currency: e.currency },
    });
  }
}

@EventsHandler(PayoutStatusChangedEvent)
export class PayoutStatusChangedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}

  async handle(e: PayoutStatusChangedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.instructorId,
      type: NotificationType.PAYOUT_STATUS_CHANGED,
      title: 'Yêu cầu rút tiền đã được cập nhật',
      body: e.note
        ? `Trạng thái mới: ${statusLabel(e.newStatus)}. Ghi chú: ${e.note}`
        : `Trạng thái mới: ${statusLabel(e.newStatus)}.`,
      actionUrl: `/payments`,
      entityType: 'payout',
      entityId: e.payoutId,
      data: { payoutId: e.payoutId, status: e.newStatus, note: e.note },
    });
  }
}

function statusLabel(status: number): string {
  switch (status) {
    case PayoutStatus.PENDING:
      return 'Đang chờ';
    case PayoutStatus.APPROVED:
      return 'Đã duyệt';
    case PayoutStatus.PAID:
      return 'Đã thanh toán';
    case PayoutStatus.REJECTED:
      return 'Bị từ chối';
    default:
      return `#${status}`;
  }
}
