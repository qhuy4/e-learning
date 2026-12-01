import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { SubmitQuizCommand } from '../command/submit-quiz.command';
import { QuizAttemptLifecycleService } from '../service/quiz-attempt-lifecycle.service';

@CommandHandler(SubmitQuizCommand)
export class SubmitQuizHandler implements ICommandHandler<SubmitQuizCommand> {
  constructor(private readonly lifecycle: QuizAttemptLifecycleService) {}
  execute(command: SubmitQuizCommand) {
    return this.lifecycle.submit(command.attemptId, Number(command.userId), command.dto.answers);
  }
}
