import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CourseApprovedEvent } from '@/modules/courses/application/event/course-approved.event';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { NotificationMailService } from '../mail/notification-mail.service';
import { instructorBaseUrl } from '@/common/utils/frontend-url.util';

@EventsHandler(CourseApprovedEvent)
export class CourseApprovedMailHandler
  implements IEventHandler<CourseApprovedEvent>
{
  constructor(
    private readonly mail: NotificationMailService,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
  ) {}

  async handle(event: CourseApprovedEvent): Promise<void> {
    const user = await this.userRepo.findOne({
      where: { id: event.instructorId },
    });
    if (!user?.email) return;
    await this.mail.sendCourseApproved({
      recipientEmail: user.email,
      recipientName: user.name,
      courseTitle: event.courseTitle,
      courseUrl: this.courseUrl(event.courseId),
    });
  }

  private courseUrl(courseId: number): string {
    const base =
      instructorBaseUrl();
    return `${base.replace(/\/$/, '')}/courses/${courseId}`;
  }
}
