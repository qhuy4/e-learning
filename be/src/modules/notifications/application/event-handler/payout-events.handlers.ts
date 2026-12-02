import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InstructorProfileTypeOrmEntity } from '@/modules/instructors/infrastructure/entity/instructor-profile.orm.entity';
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
  private readonly logger = new Logger(PayoutStatusChangedNotificationHandler.name);

  constructor(
    private readonly notifications: NotificationService,
    @InjectRepository(InstructorProfileTypeOrmEntity)
    private readonly profileRepo: Repository<InstructorProfileTypeOrmEntity>,
  ) {}

  async handle(e: PayoutStatusChangedEvent): Promise<void> {
    // instructor_payouts.instructor_id là instructor_profiles.id (không phải users.id)
    // -> phải resolve ra user_id mới đúng người nhận thông báo.
    const profile = await this.profileRepo.findOne({
      where: { id: Number(e.instructorId) },
      select: { id: true, userId: true },
    });
    if (!profile) {
      this.logger.warn(
        `PayoutStatusChangedEvent: không tìm thấy instructor_profiles.id=${e.instructorId}, bỏ qua thông báo cho payout ${e.payoutId}`,
      );
      return;
    }

    await this.notifications.notify({
      userId: Number(profile.userId),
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
    case 1:
      return 'Đang chờ';
    case 2:
      return 'Đã duyệt';
    case 3:
      return 'Đã thanh toán';
    case 4:
      return 'Bị từ chối';
    default:
      return `#${status}`;
  }
}
