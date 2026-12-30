import { adminRootApi as api } from "@/shared/lib/axios";
import type {
  CreateFlashcardSetPayload,
  UpdateFlashcardSetPayload,
  UpsertFlashcardItemPayload,
} from "../types/flashcard.types";

export const adminFlashcardService = {
  getAllSets: async () => {
    const response = await api.get("/admin/flashcards/sets");
    return response.data;
  },

  createSet: async (payload: CreateFlashcardSetPayload) => {
    const response = await api.post("/admin/flashcards/sets", payload);
    return response.data;
  },

  updateSet: async (id: number | string, payload: UpdateFlashcardSetPayload) => {
    const response = await api.put(`/admin/flashcards/sets/${id}`, payload);
    return response.data;
  },

  deleteSet: async (id: number | string) => {
    const response = await api.delete(`/admin/flashcards/sets/${id}`);
    return response.data;
  },

  getSetCards: async (id: number | string) => {
    const response = await api.get(`/admin/flashcards/sets/${id}/cards`);
    return response.data;
  },

  addCard: async (payload: UpsertFlashcardItemPayload & { setId: number }) => {
    const response = await api.post("/admin/flashcards/cards", payload);
    return response.data;
  },

  updateCard: async (id: number | string, payload: UpsertFlashcardItemPayload) => {
    const response = await api.put(`/admin/flashcards/cards/${id}`, payload);
    return response.data;
  },

  deleteCard: async (id: number | string) => {
    const response = await api.delete(`/admin/flashcards/cards/${id}`);
    return response.data;
  },

  batchImportCards: async (id: number | string, cards: UpsertFlashcardItemPayload[]) => {
    const response = await api.post(`/admin/flashcards/sets/${id}/batch-import`, { cards });
    return response.data;
  },
};
