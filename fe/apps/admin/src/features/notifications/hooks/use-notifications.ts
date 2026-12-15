import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  notificationService,
  type NotificationScope,
} from "@/features/notifications/services/notification.service";
import { useNotificationSocket } from "@fe/lib/notifications";
import { useAuth } from "@/features/auth/hook/useAuth";

export const notificationKeys = {
  all: ["notifications"] as const,
  lists: () => [...notificationKeys.all, "list"] as const,
  list: (
    scope: NotificationScope,
    page: number,
    limit: number,
    type?: string,
    isRead?: boolean,
    keyword?: string,
  ) =>
    [...notificationKeys.lists(), scope, { page, limit, type, isRead, keyword }] as const,
  details: () => [...notificationKeys.all, "detail"] as const,
  detail: (id: string) => [...notificationKeys.details(), id] as const,
  unreadCounts: () => [...notificationKeys.all, "unreadCount"] as const,
  unreadCount: (scope: NotificationScope = "mine") =>
    [...notificationKeys.unreadCounts(), scope] as const,
};

export function useNotifications(
  page: number,
  limit: number,
  type?: string,
  isRead?: boolean,
  keyword?: string,
  scope: NotificationScope = "mine",
) {
  return useQuery({
    queryKey: notificationKeys.list(scope, page, limit, type, isRead, keyword),
    queryFn: () =>
      notificationService.list({ page, limit, type, isRead, keyword, scope }),
  });
}

export function useNotification(id: string, scope: NotificationScope = "mine") {
  return useQuery({
    queryKey: notificationKeys.detail(id),
    queryFn: () => notificationService.getById(id, scope),
    enabled: !!id,
  });
}

export function useUnreadCount(scope: NotificationScope = "mine") {
  return useQuery({
    queryKey: notificationKeys.unreadCount(scope),
    queryFn: () => notificationService.unreadCount(scope),
    refetchInterval: 30000,
  });
}

export function useMarkAsRead(scope: NotificationScope = "mine") {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationService.markAsRead(id, scope),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCounts() });
    },
  });
}

export function useMarkAllAsRead(scope: NotificationScope = "mine") {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationService.markAllAsRead(scope),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCounts() });
    },
  });
}

export function useDeleteNotification(scope: NotificationScope = "mine") {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationService.remove(id, scope),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCounts() });
    },
  });
}

export function useNotificationRealtime() {
  const queryClient = useQueryClient();
  const { token } = useAuth();
  const baseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

  const onNotification = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
    void queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCounts() });
  }, [queryClient]);

  return useNotificationSocket({ token, baseUrl, onNotification });
}
