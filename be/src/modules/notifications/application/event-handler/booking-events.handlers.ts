import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import {
  BookingCreatedEvent,
  BookingStatusChangedEvent,
} from '@/modules/bookings/application/event/booking-events';
import { BookingStatusEnum } from '@/modules/bookings/domain/enum/booking-status.enum';

@EventsHandler(BookingCreatedEvent)
export class BookingCreatedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: BookingCreatedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.instructorId,
      type: NotificationType.BOOKING_CREATED,
      title: 'Lịch hẹn mới',
      body: `Bạn có lịch hẹn mới vào ${e.bookingDate} lúc ${e.startTime}.`,
      actionUrl: `/bookings/${e.bookingId}`,
      entityType: 'booking',
      entityId: e.bookingId,
      data: {
        bookingId: e.bookingId,
        date: e.bookingDate,
        startTime: e.startTime,
        endTime: e.endTime,
      },
    });
  }
}

@EventsHandler(BookingStatusChangedEvent)
export class BookingStatusChangedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: BookingStatusChangedEvent): Promise<void> {
    let type: string;
    let title: string;

    if (e.newStatus === BookingStatusEnum.CONFIRMED) {
      type = NotificationType.BOOKING_CONFIRMED;
      title = 'Lịch hẹn đã được xác nhận';
    } else if (e.newStatus === BookingStatusEnum.CANCELLED) {
      type = NotificationType.BOOKING_CANCELLED;
      title = 'Lịch hẹn đã bị huỷ';
    } else {
      return;
    }

    // Thông báo cho học viên
    await this.notifications.notify({
      userId: e.studentId,
      type,
      title,
      body: `Lịch hẹn ngày ${e.bookingDate} lúc ${e.startTime} ${e.newStatus === BookingStatusEnum.CONFIRMED ? 'đã được giảng viên xác nhận.' : 'đã bị huỷ.'}`,
      actionUrl: `/my-bookings`,
      entityType: 'booking',
      entityId: e.bookingId,
      data: { bookingId: e.bookingId, date: e.bookingDate, status: e.newStatus },
    });

    // Cancelled → cũng thông báo cho giảng viên (biết lịch trống)
    if (e.newStatus === BookingStatusEnum.CANCELLED) {
      await this.notifications.notify({
        userId: e.instructorId,
        type,
        title,
        body: `Lịch hẹn ngày ${e.bookingDate} lúc ${e.startTime} đã bị huỷ.`,
        actionUrl: `/bookings/${e.bookingId}`,
        entityType: 'booking',
        entityId: e.bookingId,
        data: { bookingId: e.bookingId, date: e.bookingDate, status: e.newStatus },
      });
    }
  }
}
