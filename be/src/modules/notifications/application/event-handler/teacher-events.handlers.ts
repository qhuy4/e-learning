import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { NotificationService } from '../notification.service';
import { NotificationMailService } from '../mail/notification-mail.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import {
  TeacherApplicationSubmittedEvent,
  TeacherReviewedEvent,
} from '@/modules/teacher/application/event/teacher-events';

@EventsHandler(TeacherApplicationSubmittedEvent)
export class TeacherApplicationSubmittedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: TeacherApplicationSubmittedEvent): Promise<void> {
    await this.notifications.notifyAdmins({
      type: NotificationType.TEACHER_APPLICATION_SUBMITTED,
      title: 'Hồ sơ giảng viên mới',
      body: `${e.applicantName} vừa nộp hồ sơ giảng viên, chờ bạn xem xét.`,
      actionUrl: `/instructors/approvals`,
      entityType: 'instructor_profile',
      entityId: e.profileId,
      data: { profileId: e.profileId, applicantUserId: e.userId, applicantName: e.applicantName },
    });
  }
}

@EventsHandler(TeacherReviewedEvent)
export class TeacherReviewedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: TeacherReviewedEvent): Promise<void> {
    if (e.approved) {
      await this.notifications.notify({
        userId: e.userId,
        type: NotificationType.TEACHER_APPROVED,
        title: 'Hồ sơ giảng viên đã được duyệt',
        body: 'Chúc mừng! Bạn có thể bắt đầu tạo khoá học và nhận lớp.',
        actionUrl: `/courses`,
        entityType: 'instructor_profile',
        entityId: e.profileId,
        data: { profileId: e.profileId },
      });
    } else {
      await this.notifications.notify({
        userId: e.userId,
        type: NotificationType.TEACHER_REJECTED,
        title: 'Hồ sơ giảng viên chưa được duyệt',
        body: e.reason ? `Lý do: ${e.reason}` : 'Vui lòng bổ sung và gửi lại hồ sơ.',
        actionUrl: `/profile`,
        entityType: 'instructor_profile',
        entityId: e.profileId,
        data: { profileId: e.profileId, reason: e.reason },
      });
    }
  }
}

@EventsHandler(TeacherReviewedEvent)
export class TeacherReviewedMailHandler {
  constructor(
    private readonly mail: NotificationMailService,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
  ) {}
  async handle(e: TeacherReviewedEvent): Promise<void> {
    const u = await this.userRepo.findOne({ where: { id: e.userId } });
    if (!u?.email) return;
    const base = process.env.FRONTEND_INSTRUCTOR_URL ?? 'http://localhost:5175';
    await this.mail.sendTeacherReviewed({
      recipientEmail: u.email,
      recipientName: u.name,
      approved: e.approved,
      reason: e.reason,
      profileUrl: `${base.replace(/\/$/, '')}/profile`,
    });
  }
}
