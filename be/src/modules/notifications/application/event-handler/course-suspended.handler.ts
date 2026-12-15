import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { CourseSuspendedEvent } from '@/modules/courses/application/event/course-suspended.event';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';

@EventsHandler(CourseSuspendedEvent)
export class CourseSuspendedNotificationHandler implements IEventHandler<CourseSuspendedEvent> {
  constructor(private readonly notifications: NotificationService) {}

  async handle(event: CourseSuspendedEvent): Promise<void> {
    await this.notifications.notify({
      userId: event.instructorId,
      type: NotificationType.COURSE_SUSPENDED,
      title: 'Khóa học đã bị đình chỉ',
      body: 'Khóa học “' + event.courseTitle + '” đã ngừng mở bán. Lý do: ' + event.reason,
      actionUrl: '/courses/' + event.courseId,
      entityType: 'course',
      entityId: event.courseId,
      data: { courseId: event.courseId, reason: event.reason },
    });
  }
}
