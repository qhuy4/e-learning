export interface CourseQuestion {
  id: string;
  content: string;
  status: number;
  lastActivityAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  course?: { id: string; title: string };
  user?: { id: string; name: string };
  answerCount?: number;
  answers?: CourseQuestionAnswer[];
}

export interface CourseQuestionAnswer {
  id: string;
  questionId: string;
  userId: string;
  content: string;
  status: number;
  createdAt: Date | null;
  user?: { id: string; name: string };
}

export const QuestionStatus = {
  HIDDEN: 0,
  VISIBLE: 1,
  CLOSED: 2,
  LEGACY_HIDDEN: 3,
} as const;

export type QuestionStatus = (typeof QuestionStatus)[keyof typeof QuestionStatus];

export const isQuestionVisible = (status: number) =>
  status === QuestionStatus.VISIBLE || status === QuestionStatus.CLOSED;

export const questionStatusLabel: Record<number, string> = {
  [QuestionStatus.HIDDEN]: "Ẩn",
  [QuestionStatus.VISIBLE]: "Hiển thị",
  [QuestionStatus.CLOSED]: "Đã khóa",
  [QuestionStatus.LEGACY_HIDDEN]: "Ẩn",
};

export const questionStatusClassName: Record<number, string> = {
  [QuestionStatus.HIDDEN]:
    "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  [QuestionStatus.VISIBLE]:
    "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  [QuestionStatus.CLOSED]: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  [QuestionStatus.LEGACY_HIDDEN]: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
};
