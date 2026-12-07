type Lesson = { id: string | number; duration: number | null };
type Progress = {
  lessonId: string | number;
  watchSeconds: number;
  isCompleted: boolean;
};

export function calculateCourseProgress<T extends Progress>(
  progresses: T[],
  lessons: Lesson[],
) {
  const lessonIds = new Set(lessons.map((lesson) => String(lesson.id)));
  const activeProgress = progresses.filter((progress) =>
    lessonIds.has(String(progress.lessonId)),
  );
  const progressByLesson = new Map(
    activeProgress.map((progress) => [String(progress.lessonId), progress]),
  );

  let completedLessons = 0;
  let totalDuration = 0;
  let watchedSeconds = 0;
  for (const lesson of lessons) {
    const duration = lesson.duration ?? 0;
    const lessonProgress = progressByLesson.get(String(lesson.id));
    totalDuration += duration;
    watchedSeconds += Math.min(lessonProgress?.watchSeconds ?? 0, duration);
    if (lessonProgress?.isCompleted) completedLessons++;
  }

  const totalLessons = lessons.length;
  const courseCompleted = totalLessons > 0 && completedLessons === totalLessons;
  const fraction =
    totalDuration > 0
      ? watchedSeconds / totalDuration
      : completedLessons / Math.max(totalLessons, 1);

  return {
    progress: courseCompleted ? 100 : Math.min(Math.round(fraction * 100), 99),
    courseCompleted,
    completedLessons,
    totalLessons,
    lessons: activeProgress,
  };
}
