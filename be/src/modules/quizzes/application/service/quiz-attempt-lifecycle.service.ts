import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Interval } from '@nestjs/schedule';
import { CommandBus } from '@nestjs/cqrs';
import { UpdateLessonProgressCommand } from '@/modules/lesson-progress/application/command/update-lesson-progress.command';
import { DataSource, EntityManager, In } from 'typeorm';
import { QuizAttemptOrmEntity } from '../../infrastructure/entity/quiz-attempt.orm-entity';
import { QuizOrmEntity } from '../../infrastructure/entity/quiz.orm-entity';
import { QuizQuestionOrmEntity } from '../../infrastructure/entity/quiz-question.orm-entity';
import { QuizOptionOrmEntity } from '../../infrastructure/entity/quiz-option.orm-entity';
import { QuizAnswerOrmEntity } from '../../infrastructure/entity/quiz-answer.orm-entity';
import { QuizAttemptMapper } from '../../infrastructure/mapper/quiz-attempt.mapper';
import { QuizAttemptStatus } from '../../domain/enums/quiz-attempt-status.enum';
import { QuizQuestionType } from '../../domain/enums/quiz-question-type.enum';
import { SubmitQuizDto } from '../../presentation/dto/submit-quiz.dto';

type Answer = SubmitQuizDto['answers'][number];

@Injectable()
export class QuizAttemptLifecycleService {
  private readonly logger = new Logger(QuizAttemptLifecycleService.name);
  private sweeping = false;
  constructor(@InjectDataSource() private readonly dataSource: DataSource, private readonly commandBus: CommandBus) {}

  async start(quizId: number, userId: number) {
    let finalizedExpired = false;
    const result = await this.dataSource.transaction(async manager => {
      // Serialize starts for the same student/quiz even when requests arrive concurrently.
      await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`quiz:${quizId}:${userId}`]);
      const quiz = await manager.findOne(QuizOrmEntity, { where: { id: String(quizId) } });
      if (!quiz) throw new NotFoundException('Không tìm thấy bài kiểm tra.');
      const repo = manager.getRepository(QuizAttemptOrmEntity);
      const active = await repo.findOne({ where: { quizId: String(quizId), userId: String(userId), status: QuizAttemptStatus.IN_PROGRESS }, order: { startedAt: 'DESC', id: 'DESC' }, lock: { mode: 'pessimistic_write' } });
      if (active) {
        const deadline = active.deadlineSnapshotSet ? active.expiresAt : (quiz.timeLimit && quiz.timeLimit > 0 ? new Date(active.startedAt.getTime() + quiz.timeLimit * 60_000) : null);
        if (!deadline || deadline.getTime() > Date.now()) {
          if (!active.deadlineSnapshotSet) {
            active.expiresAt = deadline;
            active.deadlineSnapshotSet = true;
            await repo.save(active);
          }
          return { ...QuizAttemptMapper.toDomain(active), expiresAt: deadline?.toISOString() ?? null, serverNow: new Date().toISOString() };
        }
        // Expired attempts created before this feature have no reliable draft; do not change legacy data.
        if (active.expiresAt) {
          await this.finish(manager, active, active.draftAnswers ?? []);
          finalizedExpired = true;
        }
      }
      if (quiz.attemptLimitEnabled && quiz.maxAttempts > 0) {
        const used = await repo.count({ where: { quizId: String(quizId), userId: String(userId), status: QuizAttemptStatus.SUBMITTED } });
        if (used >= quiz.maxAttempts) return { limitReached: true as const };
      }
      const startedAt = new Date();
      const expiresAt = quiz.timeLimit && quiz.timeLimit > 0 ? new Date(startedAt.getTime() + quiz.timeLimit * 60_000) : null;
      const attempt = await repo.save(repo.create({ quizId: String(quizId), userId: String(userId), startedAt, expiresAt, deadlineSnapshotSet: true, draftAnswers: [], status: QuizAttemptStatus.IN_PROGRESS }));
      return { ...QuizAttemptMapper.toDomain(attempt), expiresAt: expiresAt?.toISOString() ?? null, serverNow: new Date().toISOString() };
    });
    if (finalizedExpired) await this.trySyncCompletedQuizLessons(String(quizId), userId);
    if ('limitReached' in result) throw new ForbiddenException('Bạn đã sử dụng hết số lần làm bài kiểm tra.');
    return result;
  }

  async saveDraft(attemptId: string, userId: number, answers: Answer[]) {
    return this.dataSource.transaction(async manager => {
      const attempt = await manager.getRepository(QuizAttemptOrmEntity).findOne({ where: { id: attemptId }, lock: { mode: 'pessimistic_write' } });
      if (!attempt) throw new NotFoundException('Không tìm thấy lượt làm bài.');
      if (Number(attempt.userId) !== userId) throw new ForbiddenException('Bạn không có quyền sửa bài này.');
      if (attempt.status !== QuizAttemptStatus.IN_PROGRESS) throw new BadRequestException('Bài kiểm tra đã được nộp.');
      const quiz = await manager.findOne(QuizOrmEntity, { where: { id: attempt.quizId } });
      if (!quiz) throw new NotFoundException('Không tìm thấy bài kiểm tra.');
      const deadline = attempt.deadlineSnapshotSet ? attempt.expiresAt : (quiz.timeLimit && quiz.timeLimit > 0 ? new Date(attempt.startedAt.getTime() + quiz.timeLimit * 60_000) : null);
      if (deadline && deadline.getTime() <= Date.now()) throw new BadRequestException('Đã hết thời gian làm bài.');
      const questions = await manager.find(QuizQuestionOrmEntity, { where: { quizId: attempt.quizId }, select: { id: true } });
      const ids = new Set(questions.map(q => q.id));
      const seen = new Set<string>();
      for (const answer of answers) {
        if (!ids.has(answer.questionId) || seen.has(answer.questionId)) throw new BadRequestException('Danh sách câu trả lời không hợp lệ.');
        seen.add(answer.questionId);
      }
      attempt.draftAnswers = answers;
      await manager.save(attempt);
      return { saved: true };
    });
  }

  async submit(attemptId: string, userId: number, answers: Answer[] | null) {
    const result = await this.dataSource.transaction(async manager => {
      const attempt = await manager.getRepository(QuizAttemptOrmEntity).findOne({ where: { id: attemptId }, lock: { mode: 'pessimistic_write' } });
      if (!attempt) throw new NotFoundException('Không tìm thấy lượt làm bài.');
      if (Number(attempt.userId) !== userId) throw new ForbiddenException('Bạn không có quyền nộp bài này.');
      if (attempt.status === QuizAttemptStatus.SUBMITTED) return QuizAttemptMapper.toDomain(attempt);
      const quiz = await manager.findOne(QuizOrmEntity, { where: { id: attempt.quizId } });
      if (!quiz) throw new NotFoundException('Không tìm thấy bài kiểm tra.');
      const deadline = attempt.deadlineSnapshotSet ? attempt.expiresAt : (quiz.timeLimit && quiz.timeLimit > 0 ? new Date(attempt.startedAt.getTime() + quiz.timeLimit * 60_000) : null);
      // After the deadline only the last server-saved draft may be graded.
      const expired = !!deadline && Date.now() > deadline.getTime();
      return this.finish(manager, attempt, expired || answers === null ? (attempt.draftAnswers ?? []) : answers);
    });
    await this.trySyncCompletedQuizLessons(String(result.quizId), userId);
    return result;
  }

  private async finish(manager: EntityManager, attempt: QuizAttemptOrmEntity, answers: Answer[]) {
    const questions = await manager.find(QuizQuestionOrmEntity, { where: { quizId: attempt.quizId } });
    const options = questions.length ? await manager.find(QuizOptionOrmEntity, { where: { questionId: In(questions.map(q => q.id)) } }) : [];
    const byQuestion = new Map(answers.map(a => [a.questionId, a]));
    let score = 0; let correctCount = 0;
    const graded = questions.map(q => {
      const answer = byQuestion.get(q.id);
      const correct = options.find(o => o.questionId === q.id && o.isCorrect);
      const isCorrect = !!correct && (q.type === QuizQuestionType.FILL_BLANK
        ? !!answer?.answerText && correct.content.trim().toLowerCase() === answer.answerText.trim().toLowerCase()
        : !!answer?.selectedOptionId && answer.selectedOptionId === correct.id);
      if (isCorrect) { correctCount++; score += q.points; }
      return { attemptId: attempt.id, questionId: q.id, selectedOptionId: answer?.selectedOptionId ?? null, answerText: answer?.answerText ?? null, isCorrect, earnedPoints: isCorrect ? q.points : 0 };
    });
    if (graded.length) await manager.getRepository(QuizAnswerOrmEntity).upsert(graded, ['attemptId', 'questionId']);
    attempt.score = score; attempt.correctCount = correctCount; attempt.totalQuestions = questions.length;
    attempt.status = QuizAttemptStatus.SUBMITTED; attempt.submittedAt = new Date(); attempt.draftAnswers = answers;
    return QuizAttemptMapper.toDomain(await manager.save(attempt));
  }

  private async trySyncCompletedQuizLessons(quizId: string, userId: number) {
    try {
      await this.syncCompletedQuizLessons(quizId, userId);
    } catch (error) {
      this.logger.error(`Không thể đồng bộ tiến độ quiz ${quizId}: ${(error as Error).message}`);
    }
  }

  private async syncCompletedQuizLessons(quizId: string, userId: number) {
    // A quiz lesson is complete only after every attached quiz has a passing submission.
    const rows: Array<{ lesson_id: string; course_id: string }> = await this.dataSource.query(`
      SELECT DISTINCT l.id AS lesson_id, s.course_id
      FROM lesson_quizzes source
      JOIN lessons l ON l.id = source.lesson_id AND l.type = 'quiz' AND l.deleted_at IS NULL
      JOIN sections s ON s.id = l.section_id AND s.deleted_at IS NULL
      JOIN enrollments e ON e.course_id = s.course_id AND e.user_id = $2 AND e.status = 1
      WHERE source.quiz_id = $1 AND NOT EXISTS (
        SELECT 1 FROM lesson_quizzes required
        JOIN quizzes q ON q.id = required.quiz_id
        WHERE required.lesson_id = l.id AND NOT EXISTS (
          SELECT 1 FROM quiz_attempts a WHERE a.quiz_id = q.id AND a.user_id = $2
            AND a.status = 'SUBMITTED' AND a.score >= q.passing_score
        )
      )`, [quizId, userId]);
    for (const row of rows) {
      await this.commandBus.execute(new UpdateLessonProgressCommand(userId, Number(row.course_id), Number(row.lesson_id), 0, 100));
    }
  }

  @Interval(5000)
  async finalizeExpired() {
    if (this.sweeping) return;
    this.sweeping = true;
    try {
      const rows = await this.dataSource.getRepository(QuizAttemptOrmEntity).createQueryBuilder('a')
        .where('a.status = :status', { status: QuizAttemptStatus.IN_PROGRESS })
        .andWhere('a.expires_at IS NOT NULL AND a.expires_at <= NOW()')
        .orderBy('a.expires_at', 'ASC').limit(100).getMany();
      for (const row of rows) {
        try {
          await this.submit(row.id, Number(row.userId), null);
        }
        catch (error) { this.logger.error(`Không thể tự nộp lượt ${row.id}: ${(error as Error).message}`); }
      }
    } finally { this.sweeping = false; }
  }
}
