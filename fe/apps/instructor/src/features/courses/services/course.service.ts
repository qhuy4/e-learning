import { api } from "@fe/lib/axios";
import { instructorApi, instructorRootApi } from "@/shared/lib/axios";

export interface Category {
  id: string;
  name: string;
  slug: string;
  children?: Category[];
}

export type CourseListParams = {
  page?: number;
  limit?: number;
  level?: number;
  keyword?: string;
  status?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
};

export const courseService = {
  async getCategories() {
    const response = await api.get("/categories");
    return response.data;
  },

  async getCourses(params: CourseListParams) {
    const response = await instructorApi.get("/courses", { params });
    return response.data;
  },

  async getCourseById(id: string) {
    const response = await instructorApi.get(`/courses/${id}`);
    return response.data;
  },

  async createCourse(data: FormData) {
    const response = await instructorApi.post("/courses", data, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  async updateCourse(id: string, data: FormData) {
    const response = await instructorApi.patch(`/courses/${id}`, data, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  async deleteCourse(id: string) {
    const response = await instructorApi.delete(`/courses/${id}`);
    return response.data;
  },

  async cloneCourse(id: string) {
    const response = await instructorApi.post(`/courses/${id}/clone`);
    return response.data;
  },

  async createSection(courseId: number, section: { title: string; position?: number; description?: string }) {
    const response = await instructorApi.post(`/courses/${courseId}/sections`, section);
    return response.data;
  },

  async updateSection(courseId: number, sectionId: number, data: { title?: string; position?: number }) {
    const response = await instructorApi.patch(`/courses/${courseId}/sections/${sectionId}`, data);
    return response.data;
  },

  async deleteSection(courseId: number, sectionId: number) {
    const response = await instructorApi.delete(`/courses/${courseId}/sections/${sectionId}`);
    return response.data;
  },

  async createLesson(sectionId: number, data: FormData) {
    const response = await instructorApi.post(`/sections/${sectionId}/lessons`, data, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  async updateLesson(id: number, data: FormData) {
    const response = await instructorApi.patch(`/lessons/${id}`, data, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  async reorderLessons(courseId: number, sectionId: string, lessonIds: string[]) {
    await instructorApi.patch(`/courses/${courseId}/sections/${sectionId}/lessons/order`, { lessonIds });
  },

  async deleteLesson(id: number) {
    const response = await instructorApi.delete(`/lessons/${id}`);
    return response.data;
  },

  async cancelReview(id: string) {
    const response = await instructorApi.post(`/courses/${id}/cancel-review`);
    return response.data;
  },

  async createPreviewToken(id: string): Promise<{ token: string }> {
    const response = await instructorRootApi.post<{
      data: { token: string };
    }>(`/courses/${id}/preview-token`);
    return response.data.data;
  },
};
