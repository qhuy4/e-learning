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

/**
 * Mọi key đều gắn userId (B2): hai tài khoản đăng nhập kế tiếp nhau trên
 * cùng trình duyệt không dùng chung cache thông báo.
 */
export const notificationKeys = {
  all: (userId?: number) => ["notifications", userId ?? "anon"] as const,
  lists: (userId?: number) => [...notificationKeys.all(userId), "list"] as const,
  list: (
    userId: number | undefined,
    page: number,
    limit: number,
    type?: string,
    isRead?: boolean,
    keyword?: string,
  ) =>
    [...notificationKeys.lists(userId), { page, limit, type, isRead, keyword }] as const,
  detail: (userId: number | undefined, id: string) =>
    [...notificationKeys.all(userId), "detail", id] as const,
  unreadCount: (userId?: number) => [...notificationKeys.all(userId), "unreadCount"] as const,
};

/**
 * @param useUserId hook trả về id của người dùng hiện tại (từ useAuth của app),
 * dùng để gắn vào mọi query key.
 */
export function createNotificationQueries<TPage>(
  notificationService: NotificationService<TPage>,
  useUserId: () => number | undefined,
) {
  function useNotifications(
    page: number,
    limit: number,
    type?: string,
    isRead?: boolean,
    keyword?: string,
  ) {
    const uid = useUserId();
    return useQuery({
      queryKey: notificationKeys.list(uid, page, limit, type, isRead, keyword),
      queryFn: () =>
        notificationService.list({ page, limit, type, isRead, keyword }),
    });
  }

  function useUnreadCount() {
    const uid = useUserId();
    return useQuery({
      queryKey: notificationKeys.unreadCount(uid),
      queryFn: () => notificationService.unreadCount(),
      refetchInterval: 30000,
    });
  }

  function useMarkAsRead() {
    const queryClient = useQueryClient();
    const uid = useUserId();
    return useMutation({
      mutationFn: (id: string) => notificationService.markAsRead(id),
      onSuccess: (_data, id) => {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.lists(uid) });
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.detail(uid, id),
        });
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.unreadCount(uid),
        });
      },
    });
  }

  function useMarkAllAsRead() {
    const queryClient = useQueryClient();
    const uid = useUserId();
    return useMutation({
      mutationFn: () => notificationService.markAllAsRead(),
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.lists(uid) });
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.unreadCount(uid),
        });
      },
    });
  }

  function useDeleteNotification() {
    const queryClient = useQueryClient();
    const uid = useUserId();
    return useMutation({
      mutationFn: (id: string) => notificationService.remove(id),
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.lists(uid) });
        void queryClient.invalidateQueries({
          queryKey: notificationKeys.unreadCount(uid),
        });
      },
    });
  }

  return { useNotifications, useUnreadCount, useMarkAsRead, useMarkAllAsRead, useDeleteNotification };
}
