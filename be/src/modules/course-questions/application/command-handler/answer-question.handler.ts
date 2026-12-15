import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AnswerQuestionCommand } from '@/modules/course-questions/application/command/answer-question.command';
import { CourseQuestionAnswerOrmEntity } from '@/modules/course-questions/infrastructure/entity/course-question-answer.orm-entity';
import { CourseQuestionOrmEntity } from '@/modules/course-questions/infrastructure/entity/course-question.orm-entity';
import { QuestionAnsweredEvent, QuestionFollowedUpEvent } from '@/modules/course-questions/application/event/qa-events';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CourseQuestionStatus } from '../../domain/course-question-status';

@CommandHandler(AnswerQuestionCommand)
export class AnswerQuestionHandler implements ICommandHandler<AnswerQuestionCommand> {
  constructor(
    @InjectRepository(CourseQuestionOrmEntity)
    private readonly questionRepo: Repository<CourseQuestionOrmEntity>,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: AnswerQuestionCommand) {
    const { questionId, userId, content } = command;

    const { result, question } = await this.questionRepo.manager.transaction(async (manager) => {
      const questions = manager.getRepository(CourseQuestionOrmEntity);
      const question = await questions.findOne({
        where: { id: String(questionId) },
        lock: { mode: 'pessimistic_write' },
      });
      if (!question) throw new NotFoundException('Không tìm thấy câu hỏi.');
      if (question.status !== CourseQuestionStatus.OPEN) {
        throw new ConflictException('Câu hỏi hiện không nhận trả lời.');
      }

      const answers = manager.getRepository(CourseQuestionAnswerOrmEntity);
      const saved = await answers.save(answers.create({
        questionId: String(questionId),
        userId: String(userId),
        content,
        status: 1,
      }));
      await questions.update(question.id, { lastActivityAt: new Date() });
      const result = await answers.findOneOrFail({
        where: { id: saved.id },
        relations: { user: true },
      });
      return { result, question };
    });

    try {
      if (String(question.userId) === String(userId)) {
        this.eventBus.publish(new QuestionFollowedUpEvent(
          questionId,
          Number(question.courseId),
          Number(userId),
          result.user?.name ?? 'Người học',
          content.substring(0, 80),
        ));
      } else {
        this.eventBus.publish(
          new QuestionAnsweredEvent(
            Number(questionId),
            Number(question.userId),
            Number(userId),
            result.user?.name ?? 'Giảng viên',
            content.substring(0, 80),
            question.courseId ? Number(question.courseId) : null,
          ),
        );
      }
    } catch {
      // swallow
    }

    return {
      id: Number(result.id),
      questionId: Number(result.questionId),
      userId: Number(result.userId),
      content: result.content,
      status: result.status,
      createdAt: result.createdAt,
      user: result.user
        ? { id: Number(result.user.id), name: result.user.name }
        : undefined,
    };
  }
}
