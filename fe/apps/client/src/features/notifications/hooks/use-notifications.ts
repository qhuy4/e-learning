import { createNotificationQueries, notificationKeys } from "@fe/hooks/notification-queries";
import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { notificationService } from "../services/notification.service";
import { useNotificationSocket } from "@fe/lib/notifications";
import { useAuth } from "@/features/auth/hooks/use-auth";

export { notificationKeys };

/**
 * Mọi query key đều gắn userId để hai tài khoản không dùng chung một cache
 * (chốt chặn B2); kết hợp queryClient.clear() khi logout trong shared/lib/axios.ts.
 */
export const {
  useNotifications,
  useUnreadCount,
  useMarkAsRead,
  useMarkAllAsRead,
  useDeleteNotification,
} = createNotificationQueries(notificationService, () => useAuth().user?.id);

/**
 * Subscribe realtime socket: khi có notification mới -> invalidate cache
 * để list + unread count refetch.
 */
export function useNotificationRealtime() {
  const queryClient = useQueryClient();
  const { token, user } = useAuth();
  const uid = user?.id;
  const baseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

  const onNotification = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: notificationKeys.lists(uid) });
    void queryClient.invalidateQueries({
      queryKey: notificationKeys.unreadCount(uid),
    });
  }, [queryClient, uid]);

  return useNotificationSocket({ token, baseUrl, onNotification });
}
