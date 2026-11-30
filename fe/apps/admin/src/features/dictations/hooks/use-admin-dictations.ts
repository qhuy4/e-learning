import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminDictationService } from "../services/dictation.service";
import type { Dictation } from "../types/dictation.types";

export const useGetAdminDictations = () => {
  return useQuery({
    queryKey: ["admin-dictations"],
    queryFn: () => adminDictationService.getAll(),
  });
};

export const useGetAdminDictationById = (id?: number | string) => {
  return useQuery({
    queryKey: ["admin-dictation", id],
    queryFn: () => adminDictationService.getById(id!),
    enabled: !!id,
  });
};

export const useCreateAdminDictation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ data, audioFile }: { data: Dictation; audioFile?: File }) =>
      adminDictationService.create(data, audioFile),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-dictations"] });
    },
  });
};

export const useUpdateAdminDictation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data, audioFile }: { id: number | string; data: Partial<Dictation>; audioFile?: File }) =>
      adminDictationService.update(id, data, audioFile),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin-dictations"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dictation", variables.id] });
    },
  });
};

export const useDeleteAdminDictation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number | string) => adminDictationService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-dictations"] });
    },
  });
};
