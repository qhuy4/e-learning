import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CourseRejectedEvent } from '@/modules/courses/application/event/course-rejected.event';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { NotificationMailService } from '../mail/notification-mail.service';
import { instructorBaseUrl } from '@/common/utils/frontend-url.util';

@EventsHandler(CourseRejectedEvent)
export class CourseRejectedMailHandler
  implements IEventHandler<CourseRejectedEvent>
{
  constructor(
    private readonly mail: NotificationMailService,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
  ) {}

  async handle(event: CourseRejectedEvent): Promise<void> {
    const user = await this.userRepo.findOne({
      where: { id: event.instructorId },
    });
    if (!user?.email) return;
    await this.mail.sendCourseRejected({
      recipientEmail: user.email,
      recipientName: user.name,
      courseTitle: event.courseTitle,
      reason: event.reason,
      courseUrl: this.courseUrl(event.courseId),
    });
  }

  private courseUrl(courseId: number): string {
    const base = instructorBaseUrl();
    return `${base.replace(/\/$/, '')}/courses/${courseId}`;
  }
}
