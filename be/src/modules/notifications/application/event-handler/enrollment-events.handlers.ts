import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import { EnrollmentCreatedEvent } from '@/modules/enrollments/application/event/enrollment-created.event';
import { EnrollmentCompletedEvent } from '@/modules/enrollments/application/event/enrollment-completed.event';

@EventsHandler(EnrollmentCreatedEvent)
export class EnrollmentCreatedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: EnrollmentCreatedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.userId,
      type: NotificationType.ENROLLMENT_CREATED,
      title: 'Chào mừng đến với khoá học',
      body: e.courseTitle
        ? `Bạn đã đăng ký khoá học "${e.courseTitle}". Bắt đầu học ngay!`
        : 'Bạn đã đăng ký một khoá học mới.',
      actionUrl: `/learning/${e.courseId}`,
      entityType: 'course',
      entityId: e.courseId,
      data: { courseId: e.courseId, courseTitle: e.courseTitle },
    });
  }
}

@EventsHandler(EnrollmentCompletedEvent)
export class EnrollmentCompletedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: EnrollmentCompletedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.userId,
      type: NotificationType.ENROLLMENT_COMPLETED,
      title: 'Chúc mừng! Bạn đã hoàn thành khoá học',
      body: e.courseTitle
        ? `Bạn đã hoàn thành "${e.courseTitle}". Chứng chỉ sẽ sớm được cấp.`
        : 'Bạn đã hoàn thành một khoá học.',
      actionUrl: `/my-courses`,
      entityType: 'course',
      entityId: e.courseId,
      data: { courseId: e.courseId, courseTitle: e.courseTitle },
    });

    if (e.instructorId) {
      await this.notifications.notify({
        userId: e.instructorId,
        type: NotificationType.ENROLLMENT_COMPLETED,
        title: 'Học viên hoàn thành khoá học',
        body: e.courseTitle
          ? `Một học viên đã hoàn thành "${e.courseTitle}".`
          : 'Một học viên đã hoàn thành khoá học của bạn.',
        actionUrl: `/courses/${e.courseId}`,
        entityType: 'course',
        entityId: e.courseId,
        data: { courseId: e.courseId, courseTitle: e.courseTitle },
      });
    }
  }
}
