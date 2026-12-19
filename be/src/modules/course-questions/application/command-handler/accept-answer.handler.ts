import {
  CommandHandler,
  EventBus,
  ICommandHandler,
} from '@nestjs/cqrs';
import { ConflictException, ForbiddenException, Inject, NotFoundException } from '@nestjs/common';
import { AcceptAnswerCommand } from '@/modules/course-questions/application/command/accept-answer.command';
import {
  COURSE_QUESTION_REPOSITORY,
  ICourseQuestionRepository,
} from '@/modules/course-questions/domain/repository/course-question.repository';
import { isVisibleCourseQuestion } from '@/modules/course-questions/domain/course-question-status';
import { AnswerAcceptedEvent } from '@/modules/course-questions/application/event/qa-events';

@CommandHandler(AcceptAnswerCommand)
export class AcceptAnswerHandler implements ICommandHandler<AcceptAnswerCommand> {
  constructor(
    @Inject(COURSE_QUESTION_REPOSITORY)
    private readonly questionRepository: ICourseQuestionRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: AcceptAnswerCommand) {
    const question = await this.questionRepository.findById(command.questionId);
    if (!question) {
      throw new NotFoundException('Không tìm thấy câu hỏi.');
    }
    // Chỉ người đặt câu hỏi mới được chấp nhận / bỏ chấp nhận câu trả lời.
    if (question.userId !== command.userId) {
      throw new ForbiddenException(
        'Chỉ người đặt câu hỏi mới được chấp nhận câu trả lời.',
      );
    }
    if (!isVisibleCourseQuestion(question.status)) {
      throw new ConflictException('Câu hỏi không còn mở để thao tác.');
    }

    const result = await this.questionRepository.acceptAnswer(
      command.questionId,
      command.answerId,
      command.accept,
    );
    if (!result) {
      throw new NotFoundException('Không tìm thấy câu trả lời.');
    }

    // Chỉ phát thông báo khi VỪA chấp nhận (tránh spam nếu bấm lặp lại).
    if (command.accept && result.changed) {
      this.eventBus.publish(
        new AnswerAcceptedEvent(
          result.answerId,
          command.questionId,
          result.answererId,
          question.userId,
          question.user?.name ?? null,
          question.courseId ?? null,
        ),
      );
    }

    return {
      accepted: command.accept,
      answerId: result.answerId,
      changed: result.changed,
    };
  }
}
