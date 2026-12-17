import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

interface NotificationQueryParams {
  page: number;
  limit: number;
  type?: string;
  isRead?: boolean;
  keyword?: string;
}

interface NotificationService<TPage> {
  list: (params: NotificationQueryParams) => Promise<TPage>;
  unreadCount: () => Promise<{ count: number }>;
  markAsRead: (id: string) => Promise<unknown>;
  markAllAsRead: () => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
}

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

export function createNotificationQueries<TPage>(notificationService: NotificationService<TPage>) {
  function useNotifications(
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

  function useUnreadCount() {
    return useQuery({
      queryKey: notificationKeys.unreadCount(),
      queryFn: () => notificationService.unreadCount(),
      refetchInterval: 30000,
    });
  }

  function useMarkAsRead() {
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

  function useMarkAllAsRead() {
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

  function useDeleteNotification() {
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

  return { useNotifications, useUnreadCount, useMarkAsRead, useMarkAllAsRead, useDeleteNotification };
}
