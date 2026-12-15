import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { CourseRejectedEvent } from '@/modules/courses/application/event/course-rejected.event';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';

@EventsHandler(CourseRejectedEvent)
export class CourseRejectedNotificationHandler
  implements IEventHandler<CourseRejectedEvent>
{
  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: CourseRejectedEvent): Promise<void> {
    const reason = event.reason ? ` Lý do: ${event.reason}` : '';
    await this.notificationService.notify({
      userId: event.instructorId,
      type: NotificationType.COURSE_REJECTED,
      title: 'Khoá học bị từ chối',
      body: `Khoá học "${event.courseTitle}" chưa được duyệt.${reason}`,
      actionUrl: `/courses/${event.courseId}`,
      entityType: 'course',
      entityId: event.courseId,
      data: {
        courseId: event.courseId,
        courseTitle: event.courseTitle,
        reason: event.reason,
      },
    });
  }
}
