import { adminApi } from '@/shared/lib/axios';
import type { Dictation } from '../types/dictation.types';

async function postFormData(url: string, formData: FormData) {
  const response = await adminApi.post(url, formData, {
    headers: { "Content-Type": undefined },
  });
  return response.data;
}

async function putFormData(url: string, formData: FormData) {
  const response = await adminApi.put(url, formData, {
    headers: { "Content-Type": undefined },
  });
  return response.data;
}

export const adminDictationService = {
  getAll: async () => {
    const response = await adminApi.get('/dictations');
    return response.data;
  },

  getById: async (id: number | string) => {
    const response = await adminApi.get(`/dictations/${id}`);
    return response.data;
  },

  create: async (payload: Dictation, audioFile?: File) => {
    const formData = new FormData();
    formData.append("data", JSON.stringify({
      title: payload.title,
      description: payload.description,
      audioUrl: payload.audioUrl ?? null,
      audioSource: payload.audioSource ?? 'UPLOAD',
      ttsVoice: payload.ttsVoice ?? null,
      ttsRate: payload.ttsRate ?? null,
      level: payload.level,
      category: payload.category,
      sentences: payload.sentences,
    }));
    if (audioFile) {
      formData.append("audio", audioFile);
    }
    return postFormData('/dictations', formData);
  },

  update: async (id: number | string, payload: Partial<Dictation>, audioFile?: File) => {
    const formData = new FormData();
    formData.append("data", JSON.stringify({
      title: payload.title,
      description: payload.description,
      audioUrl: payload.audioUrl ?? null,
      audioSource: payload.audioSource ?? 'UPLOAD',
      ttsVoice: payload.ttsVoice ?? null,
      ttsRate: payload.ttsRate ?? null,
      level: payload.level,
      category: payload.category,
      sentences: payload.sentences,
    }));
    if (audioFile) {
      formData.append("audio", audioFile);
    }
    return putFormData(`/dictations/${id}`, formData);
  },

  delete: async (id: number | string) => {
    const response = await adminApi.delete(`/dictations/${id}`);
    return response.data;
  },
};
