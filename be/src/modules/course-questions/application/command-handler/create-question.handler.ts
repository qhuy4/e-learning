import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateQuestionCommand } from '@/modules/course-questions/application/command/create-question.command';
import { CourseQuestionOrmEntity } from '@/modules/course-questions/infrastructure/entity/course-question.orm-entity';
import { QuestionCreatedEvent } from '@/modules/course-questions/application/event/qa-events';

@CommandHandler(CreateQuestionCommand)
export class CreateQuestionHandler implements ICommandHandler<CreateQuestionCommand> {
  private readonly logger = new Logger(CreateQuestionHandler.name);

  constructor(
    @InjectRepository(CourseQuestionOrmEntity)
    private readonly questionRepo: Repository<CourseQuestionOrmEntity>,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: CreateQuestionCommand) {
    const { courseId, userId, content } = command;

    const question = this.questionRepo.create({
      courseId: String(courseId),
      userId: String(userId),
      content,
      status: 1,
      lastActivityAt: new Date(),
    });

    const saved = await this.questionRepo.save(question);

    const result = await this.questionRepo.findOneOrFail({
      where: { id: saved.id },
      relations: { course: true, user: true },
    });

    const course = result.course;
    try {
      if (course?.instructorId) {
        this.eventBus.publish(
          new QuestionCreatedEvent(
            Number(result.id),
            Number(courseId),
            course.title ?? null,
            Number(course.instructorId),
            Number(userId),
            result.user?.name ?? 'Người học',
            content.substring(0, 80),
          ),
        );
      }
    } catch (error) {
      this.logger.warn(`Unable to publish question.created for question ${result.id}`, error);
    }

    return {
      id: Number(result.id),
      courseId: Number(result.courseId),
      userId: Number(result.userId),
      content: result.content,
      status: result.status,
      lastActivityAt: result.lastActivityAt,
      createdAt: result.createdAt,
      course: course
        ? { id: Number(course.id), title: course.title }
        : undefined,
      user: result.user
        ? { id: Number(result.user.id), name: result.user.name }
        : undefined,
      answerCount: 0,
    };
  }
}
