export const CourseQuestionStatus = {
  HIDDEN: 0,
  OPEN: 1,
  CLOSED: 2,
  LEGACY_HIDDEN: 3,
} as const;

export const isVisibleCourseQuestion = (status: number): boolean =>
  status === CourseQuestionStatus.OPEN || status === CourseQuestionStatus.CLOSED;
