import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  notificationService,
  type NotificationScope,
} from "@/features/notifications/services/notification.service";
import { useNotificationSocket } from "@fe/lib/notifications";
import { useAuth } from "@/features/auth/hook/useAuth";

/**
 * Khoá cache gắn userId để hai tài khoản admin không dùng chung cache (B2),
 * kết hợp queryClient.clear() khi logout.
 */
export const notificationKeys = {
  all: (userId?: number) => ["notifications", userId ?? "anon"] as const,
  lists: (userId?: number) => [...notificationKeys.all(userId), "list"] as const,
  list: (
    userId: number | undefined,
    scope: NotificationScope,
    page: number,
    limit: number,
    type?: string,
    isRead?: boolean,
    keyword?: string,
  ) =>
    [...notificationKeys.lists(userId), scope, { page, limit, type, isRead, keyword }] as const,
  details: (userId?: number) => [...notificationKeys.all(userId), "detail"] as const,
  detail: (userId: number | undefined, id: string) =>
    [...notificationKeys.details(userId), id] as const,
  unreadCounts: (userId?: number) => [...notificationKeys.all(userId), "unreadCount"] as const,
  unreadCount: (userId?: number, scope: NotificationScope = "mine") =>
    [...notificationKeys.unreadCounts(userId), scope] as const,
};

export function useNotifications(
  page: number,
  limit: number,
  type?: string,
  isRead?: boolean,
  keyword?: string,
  scope: NotificationScope = "mine",
) {
  const { user } = useAuth();
  const uid = user?.id;
  return useQuery({
    queryKey: notificationKeys.list(uid, scope, page, limit, type, isRead, keyword),
    queryFn: () =>
      notificationService.list({ page, limit, type, isRead, keyword, scope }),
  });
}

export function useNotification(id: string, scope: NotificationScope = "mine") {
  const { user } = useAuth();
  const uid = user?.id;
  return useQuery({
    queryKey: notificationKeys.detail(uid, id),
    queryFn: () => notificationService.getById(id, scope),
    enabled: !!id,
  });
}

export function useUnreadCount(scope: NotificationScope = "mine") {
  const { user } = useAuth();
  const uid = user?.id;
  return useQuery({
    queryKey: notificationKeys.unreadCount(uid, scope),
    queryFn: () => notificationService.unreadCount(scope),
    refetchInterval: 30000,
  });
}

export function useMarkAsRead(scope: NotificationScope = "mine") {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const uid = user?.id;
  return useMutation({
    mutationFn: (id: string) => notificationService.markAsRead(id, scope),
    onSuccess: (_data, id) => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists(uid) });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.detail(uid, id) });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCounts(uid) });
    },
  });
}

export function useMarkAllAsRead(scope: NotificationScope = "mine") {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const uid = user?.id;
  return useMutation({
    mutationFn: () => notificationService.markAllAsRead(scope),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists(uid) });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCounts(uid) });
    },
  });
}

export function useDeleteNotification(scope: NotificationScope = "mine") {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const uid = user?.id;
  return useMutation({
    mutationFn: (id: string) => notificationService.remove(id, scope),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists(uid) });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCounts(uid) });
    },
  });
}

export function useNotificationRealtime() {
  const queryClient = useQueryClient();
  const { token, user } = useAuth();
  const uid = user?.id;
  const baseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

  const onNotification = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: notificationKeys.lists(uid) });
    void queryClient.invalidateQueries({ queryKey: notificationKeys.unreadCounts(uid) });
  }, [queryClient, uid]);

  return useNotificationSocket({ token, baseUrl, onNotification });
}
