import { BadRequestException } from '@nestjs/common';
import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { CourseSuspendedEvent } from '../event/course-suspended.event';
import { CourseModerationRepository } from '../../infrastructure/repository/course-moderation.repository';

export class ModerateCourseCommand {
  constructor(
    readonly courseId: string,
    readonly actorId: number,
    readonly action: 'suspended' | 'restored',
    readonly reason: string,
  ) {}
}

@CommandHandler(ModerateCourseCommand)
export class ModerateCourseHandler implements ICommandHandler<ModerateCourseCommand> {
  constructor(
    private readonly moderation: CourseModerationRepository,
    private readonly events: EventBus,
  ) {}

  async execute(command: ModerateCourseCommand) {
    const reason =
      typeof command.reason === 'string' ? command.reason.trim() : '';
    if (!reason || reason.length > 1000)
      throw new BadRequestException('Nhập lý do từ 1 đến 1.000 ký tự.');
    const course = await this.moderation.change(
      command.courseId,
      command.actorId,
      command.action,
      reason,
    );
    if (command.action === 'suspended' && course.instructorId) {
      this.events.publish(new CourseSuspendedEvent(course.id, course.instructorId, course.title, reason));
    }
    return { id: course.id, status: course.status };
  }
}
