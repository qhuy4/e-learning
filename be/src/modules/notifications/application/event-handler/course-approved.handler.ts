import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { CourseApprovedEvent } from '@/modules/courses/application/event/course-approved.event';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';

@EventsHandler(CourseApprovedEvent)
export class CourseApprovedNotificationHandler
  implements IEventHandler<CourseApprovedEvent>
{
  constructor(private readonly notificationService: NotificationService) {}

  async handle(event: CourseApprovedEvent): Promise<void> {
    await this.notificationService.notify({
      userId: event.instructorId,
      type: NotificationType.COURSE_APPROVED,
      title: 'Khoá học đã được duyệt',
      body: `Khoá học "${event.courseTitle}" đã được quản trị viên duyệt và xuất bản.`,
      actionUrl: `/courses/${event.courseId}`,
      entityType: 'course',
      entityId: event.courseId,
      data: { courseId: event.courseId, courseTitle: event.courseTitle },
    });
  }
}
