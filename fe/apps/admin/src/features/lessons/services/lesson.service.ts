import { adminRootApi } from "@/shared/lib/axios";
import type { Lesson, LessonDetail } from "../types/lesson.types";

export const lessonService = {
  createLesson: async (sectionId: number, payload: Lesson) => {
    const formData = new FormData();

    formData.append("title", payload.title);

    formData.append("type", "video");

    if (payload.videoSource instanceof File) {
      formData.append("video", payload.videoSource);
    }

    if (payload.thumbnail instanceof File) {
      formData.append("thumbnail", payload.thumbnail);
    }

    if (payload.duration !== undefined) {
      formData.append("duration", String(payload.duration));
    }

    if (payload.position !== undefined) {
      formData.append("position", String(payload.position));
    }

    if (payload.content) {
      formData.append("content", payload.content);
    }

    formData.append("isPreview", String(payload.isPreview ?? false));

    const response = await adminRootApi.post(`/sections/${sectionId}/lessons`, formData);

    return response.data;
  },
  
  getLessonById: async (id: number) => {
    const response = await adminRootApi.get<{ data: LessonDetail }>(`/instructor/lessons/${id}`);
    return response.data.data;
  },

  updateLesson: async (id: number, payload: Partial<Lesson>) => {
    const formData = new FormData();

    if (payload.title) formData.append("title", payload.title);

    if (payload.videoSource && payload.videoSource instanceof File) {
      formData.append("video", payload.videoSource);
    }

    if (payload.thumbnail && payload.thumbnail instanceof File) {
      formData.append("thumbnail", payload.thumbnail);
    }

    if (payload.duration !== undefined) {
      formData.append("duration", String(payload.duration));
    }

    if (payload.position !== undefined) {
      formData.append("position", String(payload.position));
    }

    if (payload.content !== undefined) {
      formData.append("content", payload.content);
    }

    if (payload.isPreview !== undefined) {
      formData.append("isPreview", String(payload.isPreview));
    }

    const response = await adminRootApi.patch(`/instructor/lessons/${id}`, formData);

    return response.data;
  },

  deleteLesson: async (id: number) => {
    const response = await adminRootApi.delete(`/instructor/lessons/${id}`);
    return response.data;
  },
};
