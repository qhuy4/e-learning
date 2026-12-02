import { ForbiddenException } from '@nestjs/common';
import { QuizAttemptLifecycleService } from '../service/quiz-attempt-lifecycle.service';
import { QuizAttemptOrmEntity } from '../../infrastructure/entity/quiz-attempt.orm-entity';
import { QuizAnswerOrmEntity } from '../../infrastructure/entity/quiz-answer.orm-entity';
import { QuizQuestionOrmEntity } from '../../infrastructure/entity/quiz-question.orm-entity';
import { QuizOptionOrmEntity } from '../../infrastructure/entity/quiz-option.orm-entity';
import { QuizAttemptStatus } from '../../domain/enums/quiz-attempt-status.enum';
import { QuizQuestionType } from '../../domain/enums/quiz-question-type.enum';

describe('QuizAttemptLifecycleService', () => {
  const attemptRepo = { findOne: jest.fn(), count: jest.fn(), create: jest.fn(), save: jest.fn() };
  const answerRepo = { upsert: jest.fn() };
  const manager = {
    query: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(async value => value),
    getRepository: jest.fn(entity => entity === QuizAttemptOrmEntity ? attemptRepo : entity === QuizAnswerOrmEntity ? answerRepo : null),
  };
  const source = { transaction: jest.fn(async fn => fn(manager)), query: jest.fn(async () => []) };
  let service: QuizAttemptLifecycleService;
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-01-01T10:05:00Z'));
    jest.clearAllMocks();
    service = new QuizAttemptLifecycleService(source as any, {} as any);
    manager.findOne.mockResolvedValue({ id: '14', timeLimit: 5, maxAttempts: 1, attemptLimitEnabled: true });
    manager.find.mockImplementation(async entity => entity === QuizQuestionOrmEntity ? [{ id: '1', type: QuizQuestionType.MULTIPLE_CHOICE, points: 1 }] : entity === QuizOptionOrmEntity ? [{ id: '10', questionId: '1', isCorrect: true }] : []);
  });
  afterEach(() => jest.useRealTimers());
  it('grades the stored draft rather than late incoming answers', async () => {
    attemptRepo.findOne.mockResolvedValue({ id: '2', quizId: '14', userId: '7', startedAt: new Date('2026-01-01T10:00:00Z'), expiresAt: new Date('2026-01-01T10:04:59Z'), deadlineSnapshotSet: true, draftAnswers: [{ questionId: '1', selectedOptionId: '10' }], status: QuizAttemptStatus.IN_PROGRESS });
    const result = await service.submit('2', 7, [{ questionId: '1', selectedOptionId: '99' }]);
    expect(result.score).toBe(1);
    expect(answerRepo.upsert).toHaveBeenCalledTimes(1);
  });
  it('rejects a student who has exhausted their configured limit', async () => {
    attemptRepo.findOne.mockResolvedValue(null); attemptRepo.count.mockResolvedValue(1);
    await expect(service.start(14, 7)).rejects.toBeInstanceOf(ForbiddenException);
    expect(attemptRepo.save).not.toHaveBeenCalled();
  });
  it('restores an active attempt and its draft without resetting time', async () => {
    const active = { id: '2', quizId: '14', userId: '7', startedAt: new Date('2026-01-01T10:00:00Z'), expiresAt: new Date('2026-01-01T10:06:00Z'), deadlineSnapshotSet: true, draftAnswers: [{ questionId: '1', answerText: 'hello' }], status: QuizAttemptStatus.IN_PROGRESS };
    attemptRepo.findOne.mockResolvedValue(active);
    const result = await service.start(14, 7);
    expect(result.draftAnswers).toEqual(active.draftAnswers);
    expect(attemptRepo.save).not.toHaveBeenCalled();
  });
});
