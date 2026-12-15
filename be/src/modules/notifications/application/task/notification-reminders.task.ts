import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';

import { BookingOrmEntity } from '@/modules/bookings/infrastructure/entity/booking.orm-entity';
import { BookingStatusEnum } from '@/modules/bookings/domain/enum/booking-status.enum';
import { NotificationService } from '../notification.service';
import { NotificationRepository } from '../../infrastructure/repository/notification.repository';
import { NotificationType } from '../../domain/enum/notification-type.enum';

/**
 * Các notification theo lịch (cron):
 * - Nhắc lịch hẹn 1-1 sắp diễn ra (cho cả học viên lẫn giảng viên)
 *
 * Mỗi reminder chỉ được gửi 1 lần nhờ NotificationRepository.existsForEntity.
 * (Nhắc gói premium đã bỏ theo module premium-subscriptions bị xoá ở dev.)
 */
@Injectable()
export class NotificationRemindersTask {
  private readonly logger = new Logger(NotificationRemindersTask.name);

  constructor(
    private readonly notifications: NotificationService,
    private readonly notificationRepository: NotificationRepository,
    @InjectRepository(BookingOrmEntity)
    private readonly bookingRepo: Repository<BookingOrmEntity>,
  ) {}

  private get leadMinutes(): number {
    const raw = Number(process.env.BOOKING_REMINDER_LEAD_MINUTES ?? 60);
    return Number.isFinite(raw) && raw > 0 ? raw : 60;
  }

  /**
   * Chạy mỗi 10 phút: nhắc các lịch hẹn trong `leadMinutes` phút tới.
   */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async remindUpcomingBookings(): Promise<void> {
    try {
      const now = new Date();
      const leadMs = this.leadMinutes * 60 * 1000;
      const today = this.toDateKey(now);

      const bookings = await this.bookingRepo.find({
        where: {
          booking_date: today,
          status: In([BookingStatusEnum.PENDING, BookingStatusEnum.CONFIRMED]),
        },
      });

      if (!bookings.length) return;

      let sent = 0;

      for (const booking of bookings) {
        const startAt = new Date(`${booking.booking_date}T${booking.start_time}`);
        const diffMs = startAt.getTime() - now.getTime();

        if (diffMs <= 0 || diffMs > leadMs) continue;

        const whenText = `ngày ${booking.booking_date} lúc ${booking.start_time}`;

        const studentId = Number(booking.student_id);
        const instructorId = Number(booking.instructor_id);

        if (
          studentId &&
          !(await this.notificationRepository.existsForEntity(
            NotificationType.BOOKING_REMINDER,
            'booking',
            booking.id,
            studentId,
          ))
        ) {
          await this.notifications.notify({
            userId: studentId,
            type: NotificationType.BOOKING_REMINDER,
            title: 'Sắp đến buổi học 1-1',
            body: `Buổi học của bạn vào ${whenText} (còn khoảng ${Math.round(diffMs / 60000)} phút).`,
            actionUrl: `/my-bookings`,
            entityType: 'booking',
            entityId: booking.id,
            data: {
              bookingId: booking.id,
              bookingDate: booking.booking_date,
              startTime: booking.start_time,
            },
          });
          sent += 1;
        }

        if (
          instructorId &&
          !(await this.notificationRepository.existsForEntity(
            NotificationType.BOOKING_REMINDER,
            'booking',
            booking.id,
            instructorId,
          ))
        ) {
          await this.notifications.notify({
            userId: instructorId,
            type: NotificationType.BOOKING_REMINDER,
            title: 'Sắp đến buổi học 1-1',
            body: `Buổi hẹn với học viên vào ${whenText}.`,
            actionUrl: `/bookings/${booking.id}`,
            entityType: 'booking',
            entityId: booking.id,
            data: {
              bookingId: booking.id,
              bookingDate: booking.booking_date,
              startTime: booking.start_time,
            },
          });
          sent += 1;
        }
      }

      if (sent > 0) {
        this.logger.log(`Booking reminders sent: ${sent}`);
      }
    } catch (err) {
      this.logger.error(
        `remindUpcomingBookings failed: ${(err as Error).message}`,
      );
    }
  }

  private toDateKey(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
