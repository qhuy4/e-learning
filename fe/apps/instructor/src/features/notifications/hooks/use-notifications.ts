import { useCallback } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { notificationService } from "../services/notification.service";
import { NotificationType, useNotificationSocket, type RealtimeNotificationPayload } from "@fe/lib/notifications";
import { useAuth } from "@/features/auth/hook/useAuth";

export const notificationKeys = {
  all: ["notifications"] as const,
  lists: () => [...notificationKeys.all, "list"] as const,
  list: (
    page: number,
    limit: number,
    type?: string,
    isRead?: boolean,
    keyword?: string,
  ) =>
    [...notificationKeys.lists(), { page, limit, type, isRead, keyword }] as const,
  detail: (id: string) => [...notificationKeys.all, "detail", id] as const,
  unreadCount: () => [...notificationKeys.all, "unreadCount"] as const,
};

export function useNotifications(
  page: number,
  limit: number,
  type?: string,
  isRead?: boolean,
  keyword?: string,
) {
  return useQuery({
    queryKey: notificationKeys.list(page, limit, type, isRead, keyword),
    queryFn: () =>
      notificationService.list({ page, limit, type, isRead, keyword }),
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: () => notificationService.unreadCount(),
    refetchInterval: 30000,
  });
}

export function useMarkAsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationService.markAsRead(id),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.detail(id),
      });
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.unreadCount(),
      });
    },
  });
}

export function useMarkAllAsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationService.markAllAsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.unreadCount(),
      });
    },
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationService.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.unreadCount(),
      });
    },
  });
}

export function useNotificationRealtime() {
  const queryClient = useQueryClient();
  const { token } = useAuth();
  const baseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

  const onNotification = useCallback((notification: RealtimeNotificationPayload) => {
    void queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
    void queryClient.invalidateQueries({
      queryKey: notificationKeys.unreadCount(),
    });
    if (notification.type === NotificationType.QUESTION_FOLLOWED_UP) {
      void queryClient.invalidateQueries({ queryKey: ["instructor-questions"] });
      const questionId = Number(notification.entityId);
      if (questionId > 0) {
        void queryClient.invalidateQueries({ queryKey: ["instructor-question-detail", questionId] });
      }
    }
  }, [queryClient]);

  return useNotificationSocket({ token, baseUrl, onNotification });
}
