import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { paymentsService } from "@/features/payments/services/payments.service";

type PaymentListParams = Parameters<typeof paymentsService.list>[0];

export const paymentsKeys = {
  all: ["payments"] as const,
  list: (params: PaymentListParams) => [...paymentsKeys.all, "list", params] as const,
  detail: (id: string) => [...paymentsKeys.all, "detail", id] as const,
};

export function usePayments(params: PaymentListParams) {
  return useQuery({
    queryKey: paymentsKeys.list(params),
    queryFn: () => paymentsService.list(params),
  });
}

export function usePayment(id: string) {
  return useQuery({
    queryKey: paymentsKeys.detail(id),
    queryFn: () => paymentsService.getById(id),
    enabled: !!id,
  });
}

export function useRefundPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      paymentsService.refund(id, reason),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: paymentsKeys.all });
      void queryClient.invalidateQueries({ queryKey: paymentsKeys.detail(variables.id) });
    },
  });
}

export function useRetryPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, gateway }: { id: string; gateway?: string }) =>
      paymentsService.retry(id, gateway),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: paymentsKeys.all });
      void queryClient.invalidateQueries({ queryKey: paymentsKeys.detail(variables.id) });
    },
  });
}

export function useCancelPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => paymentsService.cancel(id),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: paymentsKeys.all });
      void queryClient.invalidateQueries({ queryKey: paymentsKeys.detail(variables) });
    },
  });
}
