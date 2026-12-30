import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UpdateQuizCommand } from '../command/update-quiz.command';
import { Inject, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { IQuizRepository, QUIZ_REPOSITORY } from '../../domain/repository/quiz.repository';
import { QuizQuestionOrmEntity } from '../../infrastructure/entity/quiz-question.orm-entity';
import { QuizOptionOrmEntity } from '../../infrastructure/entity/quiz-option.orm-entity';
import { DataSource } from 'typeorm';
import { lockEditableQuiz } from '../quiz-content-policy';
import { validateQuizPassingScore } from '../validate-quiz-passing-score';

@CommandHandler(UpdateQuizCommand)
export class UpdateQuizHandler implements ICommandHandler<UpdateQuizCommand> {
  constructor(
    @Inject(QUIZ_REPOSITORY) private quizRepo: IQuizRepository,
    private readonly db: DataSource,
  ) {}
  async execute(command: UpdateQuizCommand) {
    const quiz = await this.quizRepo.findById(Number(command.id));
    if (!quiz) throw new NotFoundException('Quiz not found');
    if (command.userId && quiz.createdBy !== Number(command.userId)) throw new UnauthorizedException('You do not own this quiz');
    
    return this.db.transaction(async (manager) => {
      await lockEditableQuiz(manager, command.id, command.userId == null);
      const questionRepo = manager.getRepository(QuizQuestionOrmEntity);
      const optionRepo = manager.getRepository(QuizOptionOrmEntity);

      const { passingScore, questions } = command.dto;
      if (passingScore != null || questions !== undefined) {
        const scoringQuestions = questions ?? await questionRepo.find({
          where: { quizId: command.id },
          select: { points: true },
        });
        validateQuizPassingScore(passingScore ?? quiz.passingScore, scoringQuestions);
      }
      quiz.update({ ...command.dto, passingScore: passingScore ?? undefined });
      const savedQuiz = await this.quizRepo.update(quiz, manager);
      if (command.dto.questions !== undefined) {
        // Clear old questions
        const oldQuestions = await questionRepo.find({ where: { quizId: savedQuiz.id!.toString() } });
        if (oldQuestions.length > 0) {
          // Options will cascade delete if DB setup properly, but we can delete manually to be safe
          const qIds = oldQuestions.map(q => q.id);
          const qIdsString = qIds.map(id => id.toString());
          await optionRepo.createQueryBuilder().delete().where("question_id IN (:...ids)", { ids: qIdsString }).execute();
          await questionRepo.delete({ quizId: savedQuiz.id!.toString() });
        }
        if (command.dto.questions && command.dto.questions.length > 0) {
          for (const qDto of command.dto.questions) {
            const qEntity = questionRepo.create({
              quizId: savedQuiz.id!.toString(),
              question: qDto.question,
              type: qDto.type,
              audioUrl: qDto.audioUrl,
              imageUrl: qDto.imageUrl,
              explanation: qDto.explanation,
              points: qDto.points,
              position: qDto.position
            });
            const savedQuestion = await questionRepo.save(qEntity);
            if (qDto.options && qDto.options.length > 0) {
              const optEntities = qDto.options.map(o => optionRepo.create({
                questionId: savedQuestion.id,
                content: o.content,
                isCorrect: o.isCorrect,
                position: o.position
              }));
              await optionRepo.save(optEntities);
            }
          }
        }
      }
      return savedQuiz;
    });
  }
}
