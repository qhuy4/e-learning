import { api } from '@fe/lib/axios';
import type { Dictation } from '../types/dictation.types';

async function postFormData(url: string, formData: FormData) {
  const response = await api.post(url, formData, {
    headers: { "Content-Type": undefined },
  });
  return response.data;
}

async function putFormData(url: string, formData: FormData) {
  const response = await api.put(url, formData, {
    headers: { "Content-Type": undefined },
  });
  return response.data;
}

export const adminDictationService = {
  getAll: async () => {
    const response = await api.get('/admin/dictations');
    return response.data;
  },

  getById: async (id: number | string) => {
    const response = await api.get(`/admin/dictations/${id}`);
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
    return postFormData('/admin/dictations', formData);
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
    return putFormData(`/admin/dictations/${id}`, formData);
  },

  delete: async (id: number | string) => {
    const response = await api.delete(`/admin/dictations/${id}`);
    return response.data;
  },
};
