import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { earningsService } from "@/features/earnings/services/earnings.service";

type RevenueListParams = Parameters<typeof earningsService.listRevenueSplits>[0];
type PayoutListParams = Parameters<typeof earningsService.listPayouts>[0];

export const earningsKeys = {
  all: ["earnings"] as const,
  revenueSplits: () => [...earningsKeys.all, "revenue-splits"] as const,
  revenueSplitList: (params: RevenueListParams) =>
    [...earningsKeys.revenueSplits(), params] as const,
  revenueSummary: (instructorId?: number) =>
    [...earningsKeys.all, "revenue-summary", { instructorId }] as const,
  payouts: () => [...earningsKeys.all, "payouts"] as const,
  payoutList: (params: PayoutListParams) =>
    [...earningsKeys.payouts(), params] as const,
  payoutDetail: (id: string) => [...earningsKeys.payouts(), id] as const,
};

export function useRevenueSplits(params: RevenueListParams) {
  return useQuery({
    queryKey: earningsKeys.revenueSplitList(params),
    queryFn: () => earningsService.listRevenueSplits(params),
  });
}

export function useRevenueSummary(instructorId?: number) {
  return useQuery({
    queryKey: earningsKeys.revenueSummary(instructorId),
    queryFn: () => earningsService.getRevenueSummary({ instructorId }),
  });
}

export function usePayouts(params: PayoutListParams) {
  return useQuery({
    queryKey: earningsKeys.payoutList(params),
    queryFn: () => earningsService.listPayouts(params),
  });
}

export function usePayout(id: string) {
  return useQuery({
    queryKey: earningsKeys.payoutDetail(id),
    queryFn: () => earningsService.getPayoutById(id),
    enabled: !!id,
  });
}

export function useCreatePayout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Parameters<typeof earningsService.createPayout>[0]) =>
      earningsService.createPayout(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: earningsKeys.payouts() });
      void queryClient.invalidateQueries({ queryKey: earningsKeys.revenueSplits() });
    },
  });
}

export function useUpdatePayoutStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof earningsService.updatePayoutStatus>[1] }) =>
      earningsService.updatePayoutStatus(id, data),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: earningsKeys.payouts() });
      void queryClient.invalidateQueries({ queryKey: earningsKeys.payoutDetail(variables.id) });
    },
  });
}
