import { getInProgressSummary } from './get-student-lesson-quizzes.handler';
import { QuizAttempt } from '../../domain/entity/quiz-attempt.entity';
import { QuizAttemptStatus } from '../../domain/enums/quiz-attempt-status.enum';

describe('getInProgressSummary', () => {
  const now = new Date('2026-01-01T10:03:00Z');
  const attempt = (overrides: Partial<Parameters<typeof QuizAttempt.restore>[0]> = {}) => QuizAttempt.restore({
    id: 1, quizId: 2, userId: 3, score: 0, correctCount: 0, totalQuestions: 0,
    status: QuizAttemptStatus.IN_PROGRESS, startedAt: new Date('2026-01-01T10:00:00Z'),
    submittedAt: null, createdAt: null, deadlineSnapshotSet: true,
    expiresAt: new Date('2026-01-01T10:05:00Z'),
    draftAnswers: [{ questionId: '1', selectedOptionId: '4' }, { questionId: '2', answerText: '   ' }],
    ...overrides,
  });
  it('shows only answered questions and the saved deadline', () => {
    expect(getInProgressSummary(attempt(), 5, now)).toEqual({ expiresAt: '2026-01-01T10:05:00.000Z', serverNow: now.toISOString(), answeredCount: 1 });
  });
  it('does not report an expired attempt as resumable', () => {
    expect(getInProgressSummary(attempt(), 5, new Date('2026-01-01T10:05:00Z'))).toBeNull();
  });
  it('keeps an untimed snapshot untimed even if the quiz setting changes', () => {
    expect(getInProgressSummary(attempt({ expiresAt: null }), 5, now)?.expiresAt).toBeNull();
  });
  it('calculates deadlines for legacy attempts without a snapshot', () => {
    expect(getInProgressSummary(attempt({ deadlineSnapshotSet: false, expiresAt: null }), 5, now)?.expiresAt).toBe('2026-01-01T10:05:00.000Z');
  });
});
