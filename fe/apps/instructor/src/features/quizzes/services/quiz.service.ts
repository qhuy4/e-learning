import { instructorApi } from "@/shared/lib/axios";
import type { Quiz } from "../types/quiz.types";

export const quizService = {
  createQuiz: async (payload: Quiz) => {
    const response = await instructorApi.post('/quizzes', payload);
    return response.data;
  },
  
  updateQuiz: async (id: number, payload: Quiz) => {
    const response = await instructorApi.put(`/quizzes/${id}`, payload);
    return response.data;
  },

  getQuizById: async (id: number) => {
    const response = await instructorApi.get(`/quizzes/${id}`);
    return response.data;
  },

  deleteQuiz: async (id: number) => {
    const response = await instructorApi.delete(`/quizzes/${id}`);
    return response.data;
  },

  attachToLesson: async (quizId: number, lessonId: number | string) => {
    const response = await instructorApi.post(`/quizzes/${quizId}/attach`, { lessonId: lessonId.toString() });
    return response.data;
  },

  getLessonQuizzes: async (lessonId: number) => {
    const response = await instructorApi.get(`/quizzes/lesson/${lessonId}`);
    return response.data;
  },

  detachFromLesson: async (quizId: number, lessonId: number) => {
    const response = await instructorApi.delete(`/quizzes/${quizId}/detach/${lessonId}`);
    return response.data;
  }
};
