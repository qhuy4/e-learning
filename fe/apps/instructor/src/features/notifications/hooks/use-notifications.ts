import { createNotificationQueries, notificationKeys } from "@fe/hooks/notification-queries";
import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { notificationService } from "../services/notification.service";
import { NotificationType, useNotificationSocket, type RealtimeNotificationPayload } from "@fe/lib/notifications";
import { useAuth } from "@/features/auth/hook/useAuth";

export { notificationKeys };

export const { useNotifications, useUnreadCount, useMarkAsRead, useMarkAllAsRead, useDeleteNotification } = createNotificationQueries(notificationService);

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
