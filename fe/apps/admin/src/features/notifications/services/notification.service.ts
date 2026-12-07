import type {
  PaginatedNotificationResponse,
  Notification,
} from "../types/notification";
import { adminApi, adminRootApi } from "@/shared/lib/axios.ts";

/**
 * "mine"   -> /notifications...          : thông báo CỦA chính admin đang đăng nhập
 * "system" -> /admin/notifications...    : toàn bộ thông báo của hệ thống (chỉ admin xem được)
 *
 * Phải dùng cùng một scope cho list + read/delete, nếu không sẽ 404 vì
 * endpoint user-scoped luôn lọc theo notifiable_id = admin.id.
 */
export type NotificationScope = "mine" | "system";

const apiFor = (scope: NotificationScope) =>
  scope === "system" ? adminApi : adminRootApi;

interface ListParams {
  page: number;
  limit: number;
  type?: string;
  isRead?: boolean;
  keyword?: string;
}

export const notificationService = {
  list: async (
    params: ListParams & { scope?: NotificationScope },
  ): Promise<PaginatedNotificationResponse> => {
    const { scope = "mine", ...query } = params;
    const response = await apiFor(scope).get<PaginatedNotificationResponse>(
      "/notifications",
      { params: query },
    );
    return response.data;
  },

  getById: async (
    id: string,
    scope: NotificationScope = "mine",
  ): Promise<Notification> => {
    const response = await apiFor(scope).get(`/notifications/${id}`);
    return response.data.data;
  },

  unreadCount: async (scope: NotificationScope = "mine"): Promise<{ count: number }> => {
    const response = await apiFor(scope).get("/notifications/unread-count");
    return response.data.data;
  },

  markAsRead: async (
    id: string,
    scope: NotificationScope = "mine",
  ): Promise<{ id: string; isRead: boolean; readAt: string }> => {
    const response = await apiFor(scope).patch(`/notifications/${id}/read`);
    return response.data.data;
  },

  markAllAsRead: async (
    scope: NotificationScope = "mine",
  ): Promise<{ success: boolean }> => {
    const response = await apiFor(scope).patch("/notifications/read-all");
    return response.data.data;
  },

  remove: async (
    id: string,
    scope: NotificationScope = "mine",
  ): Promise<{ id: string }> => {
    const response = await apiFor(scope).delete(`/notifications/${id}`);
    return response.data.data;
  },
};
