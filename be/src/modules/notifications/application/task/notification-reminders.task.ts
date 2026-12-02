import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Between } from 'typeorm';

import { BookingOrmEntity } from '@/modules/bookings/infrastructure/entity/booking.orm-entity';
import { BookingStatusEnum } from '@/modules/bookings/domain/enum/booking-status.enum';
import { PremiumSubscriptionOrmEntity } from '@/modules/premium-subscriptions/infrastructure/entity/premium-subscription.orm-entity';
import { NotificationService } from '../notification.service';
import { NotificationRepository } from '../../infrastructure/repository/notification.repository';
import { NotificationType } from '../../domain/enum/notification-type.enum';

/**
 * Các notification theo lịch (cron):
 * - Nhắc lịch hẹn 1-1 sắp diễn ra (cho cả học viên lẫn giảng viên)
 * - Nhắc gói premium sắp hết hạn
 *
 * Mỗi reminder chỉ được gửi 1 lần nhờ NotificationRepository.existsForEntity.
 */
@Injectable()
export class NotificationRemindersTask {
  private readonly logger = new Logger(NotificationRemindersTask.name);

  constructor(
    private readonly notifications: NotificationService,
    private readonly notificationRepository: NotificationRepository,
    @InjectRepository(BookingOrmEntity)
    private readonly bookingRepo: Repository<BookingOrmEntity>,
    @InjectRepository(PremiumSubscriptionOrmEntity)
    private readonly subscriptionRepo: Repository<PremiumSubscriptionOrmEntity>,
  ) {}

  private get leadMinutes(): number {
    const raw = Number(process.env.BOOKING_REMINDER_LEAD_MINUTES ?? 60);
    return Number.isFinite(raw) && raw > 0 ? raw : 60;
  }

  private get subscriptionReminderDays(): number {
    const raw = Number(process.env.SUBSCRIPTION_REMINDER_DAYS ?? 7);
    return Number.isFinite(raw) && raw > 0 ? raw : 7;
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

  /**
   * Chạy mỗi ngày 08:00: nhắc các gói premium còn <= N ngày là hết hạn.
   */
  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async remindExpiringSubscriptions(): Promise<void> {
    try {
      const days = this.subscriptionReminderDays;
      const now = new Date();
      const until = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

      const subs = await this.subscriptionRepo.find({
        where: {
          status: 1,
          expiredAt: Between(now, until),
        },
      });

      if (!subs.length) return;

      let sent = 0;

      for (const sub of subs) {
        const userId = Number(sub.userId);
        if (!userId) continue;

        const expiredDays = Math.max(
          1,
          Math.ceil(
            (new Date(sub.expiredAt).getTime() - now.getTime()) /
              (24 * 60 * 60 * 1000),
          ),
        );

        // Nhắc lại mỗi `days` ngày một lần (không spam mỗi ngày).
        if (
          await this.notificationRepository.existsForEntity(
            NotificationType.SUBSCRIPTION_EXPIRING,
            'premium_subscription',
            sub.id,
            userId,
            days,
          )
        ) {
          continue;
        }

        await this.notifications.notify({
          userId,
          type: NotificationType.SUBSCRIPTION_EXPIRING,
          title: 'Gói premium sắp hết hạn',
          body: `Gói premium của bạn còn ${expiredDays} ngày sử dụng. Gia hạn để không mất quyền lợi.`,
          actionUrl: `/profile`,
          entityType: 'premium_subscription',
          entityId: sub.id,
          data: { subscriptionId: sub.id, expiredAt: sub.expiredAt },
        });
        sent += 1;
      }

      if (sent > 0) {
        this.logger.log(`Subscription expiry reminders sent: ${sent}`);
      }
    } catch (err) {
      this.logger.error(
        `remindExpiringSubscriptions failed: ${(err as Error).message}`,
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
