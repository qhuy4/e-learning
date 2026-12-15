import { instructorApi } from "@/shared/lib/axios";
import type { Question, QuestionAnswer } from "@/features/qa/types/qa";

export interface GetQuestionsParams {
  page?: number;
  limit?: number;
  courseId?: number;
  status?: number;
  keyword?: string;
  answerState?: "answered" | "unanswered";
}

export const qaService = {
  async getInstructorQuestions(params: GetQuestionsParams) {
    const response = await instructorApi.get<{ data: Question[]; meta: { totalPages: number } }>("/course-questions", { params });
    return response.data;
  },

  async getQuestionDetail(id: number) {
    const response = await instructorApi.get<{ data: Question }>(`/course-questions/${id}`);
    return response.data.data;
  },

  async createAnswer(questionId: number, content: string) {
    const response = await instructorApi.post<{ data: QuestionAnswer }>(`/course-questions/${questionId}/answers`, { content });
    return response.data.data;
  },

  async updateQuestionStatus(id: number, status: number) {
    const response = await instructorApi.patch(`/course-questions/${id}/status`, { status });
    return response.data;
  },
};
