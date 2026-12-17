import { createNotificationQueries, notificationKeys } from "@fe/hooks/notification-queries";
import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { notificationService } from "../services/notification.service";
import { useNotificationSocket } from "@fe/lib/notifications";
import { useAuth } from "@/features/auth/hooks/use-auth";

export { notificationKeys };

export const { useNotifications, useUnreadCount, useMarkAsRead, useMarkAllAsRead, useDeleteNotification } = createNotificationQueries(notificationService);

export function useNotificationRealtime() {
  const queryClient = useQueryClient();
  const { token } = useAuth();
  const baseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

  const onNotification = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
    void queryClient.invalidateQueries({
      queryKey: notificationKeys.unreadCount(),
    });
  }, [queryClient]);

  return useNotificationSocket({ token, baseUrl, onNotification });
}
