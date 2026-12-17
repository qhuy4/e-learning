import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminFlashcardService } from "../services/flashcard.service";
import type {
  CreateFlashcardSetPayload,
  UpdateFlashcardSetPayload,
  UpsertFlashcardItemPayload,
} from "../types/flashcard.types";

const SETS_KEY = ["admin-flashcard-sets"];
const cardsKey = (setId?: number) => ["admin-flashcard-cards", setId];

export const useGetAdminFlashcardSets = () => {
  return useQuery({
    queryKey: SETS_KEY,
    queryFn: () => adminFlashcardService.getAllSets(),
  });
};

export const useGetAdminFlashcardCards = (setId?: number) => {
  return useQuery({
    queryKey: cardsKey(setId),
    queryFn: () => adminFlashcardService.getSetCards(setId!),
    enabled: !!setId,
  });
};

export const useCreateAdminFlashcardSet = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateFlashcardSetPayload) =>
      adminFlashcardService.createSet(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SETS_KEY });
    },
  });
};

export const useUpdateAdminFlashcardSet = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number | string; data: UpdateFlashcardSetPayload }) =>
      adminFlashcardService.updateSet(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SETS_KEY });
    },
  });
};

export const useDeleteAdminFlashcardSet = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) => adminFlashcardService.deleteSet(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SETS_KEY });
    },
  });
};

export const useAddAdminFlashcardCard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpsertFlashcardItemPayload & { setId: number }) =>
      adminFlashcardService.addCard(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: cardsKey(variables.setId) });
      queryClient.invalidateQueries({ queryKey: SETS_KEY });
    },
  });
};

export const useUpdateAdminFlashcardCard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      setId,
      data,
    }: {
      id: number | string;
      setId: number;
      data: UpsertFlashcardItemPayload;
    }) => adminFlashcardService.updateCard(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: cardsKey(variables.setId) });
    },
  });
};

export const useDeleteAdminFlashcardCard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, setId }: { id: number | string; setId: number }) =>
      adminFlashcardService.deleteCard(id),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: cardsKey(variables.setId) });
      queryClient.invalidateQueries({ queryKey: SETS_KEY });
    },
  });
};

export const useBatchImportFlashcardCards = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      setId,
      cards,
    }: {
      setId: number;
      cards: UpsertFlashcardItemPayload[];
    }) => adminFlashcardService.batchImportCards(setId, cards),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: cardsKey(variables.setId) });
      queryClient.invalidateQueries({ queryKey: SETS_KEY });
    },
  });
};
