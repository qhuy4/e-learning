import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { CourseSubmittedForReviewEvent } from '@/modules/courses/application/event/course-submitted-for-review.event';
import { CourseReviewCancelledEvent } from '@/modules/courses/application/event/course-review-cancelled.event';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';

@EventsHandler(CourseSubmittedForReviewEvent)
export class CourseSubmittedForReviewNotificationHandler
  implements IEventHandler<CourseSubmittedForReviewEvent>
{
  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: CourseSubmittedForReviewEvent): Promise<void> {
    await this.notificationService.notifyAdmins({
      type: NotificationType.COURSE_PENDING_REVIEW,
      title: 'Khoá học chờ xét duyệt',
      body: `Khoá học "${event.courseTitle}" vừa được giảng viên gửi xét duyệt.`,
      actionUrl: `/courses/${event.courseId}`,
      entityType: 'course',
      entityId: event.courseId,
      data: { courseId: event.courseId, courseTitle: event.courseTitle },
    });
  }
}

@EventsHandler(CourseReviewCancelledEvent)
export class CourseReviewCancelledNotificationHandler
  implements IEventHandler<CourseReviewCancelledEvent>
{
  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: CourseReviewCancelledEvent): Promise<void> {
    await this.notificationService.notifyAdmins({
      type: NotificationType.COURSE_REVIEW_CANCELLED,
      title: 'Giảng viên đã rút yêu cầu xét duyệt',
      body: `Khoá học "${event.courseTitle}" đã được chuyển về bản nháp, không còn trong hàng chờ duyệt.`,
      actionUrl: `/courses/${event.courseId}`,
      entityType: 'course',
      entityId: event.courseId,
      data: { courseId: event.courseId, courseTitle: event.courseTitle },
    });
  }
}
