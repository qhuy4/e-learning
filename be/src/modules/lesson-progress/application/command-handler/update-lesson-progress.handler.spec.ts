import { calculateCourseProgress } from '../../domain/course-progress';

describe('calculateCourseProgress', () => {
  it('completes a course when every lesson is complete even without durations', () => {
    expect(
      calculateCourseProgress(
        [
          { lessonId: 1, watchSeconds: 0, isCompleted: true },
          { lessonId: 2, watchSeconds: 0, isCompleted: true },
        ],
        [
          { id: '1', duration: null },
          { id: '2', duration: null },
        ],
      ),
    ).toMatchObject({ progress: 100, courseCompleted: true });
  });

  it('reports the same completion even when legacy records dropped the final fraction of a second', () => {
    expect(
      calculateCourseProgress(
        [
          { lessonId: 1, watchSeconds: 29, isCompleted: true },
          { lessonId: 2, watchSeconds: 29, isCompleted: true },
        ],
        [
          { id: '1', duration: 30 },
          { id: '2', duration: 30 },
        ],
      ),
    ).toMatchObject({ progress: 100, courseCompleted: true });
  });

  it('caps each lesson at its duration and ignores progress from removed lessons', () => {
    expect(
      calculateCourseProgress(
        [
          { lessonId: 1, watchSeconds: 51, isCompleted: true },
          { lessonId: 3, watchSeconds: 49, isCompleted: true },
        ],
        [
          { id: '1', duration: 50 },
          { id: '2', duration: 50 },
        ],
      ),
    ).toMatchObject({
      progress: 50,
      courseCompleted: false,
      completedLessons: 1,
    });
  });

  it('never rounds up to 100 before all lessons are complete', () => {
    expect(
      calculateCourseProgress(
        [{ lessonId: 1, watchSeconds: 200, isCompleted: true }],
        [
          { id: '1', duration: 200 },
          { id: '2', duration: 1 },
        ],
      ).progress,
    ).toBe(99);
  });
});
