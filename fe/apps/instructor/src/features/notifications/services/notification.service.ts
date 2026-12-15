import { instructorRootApi } from "@/shared/lib/axios";
import type {
  Notification,
  PaginatedNotificationResponse,
} from "../types/notification";

export const notificationService = {
  list: async (params: {
    page: number;
    limit: number;
    type?: string;
    isRead?: boolean;
    keyword?: string;
  }): Promise<PaginatedNotificationResponse> => {
    const response = await instructorRootApi.get<PaginatedNotificationResponse>(
      "/notifications",
      { params },
    );
    return response.data;
  },
  getById: async (id: string): Promise<Notification> => {
    const response = await instructorRootApi.get<{ data: Notification }>(
      `/notifications/${id}`,
    );
    return response.data.data;
  },
  unreadCount: async () => {
    const response = await instructorRootApi.get<{ data: { count: number } }>(
      "/notifications/unread-count",
    );
    return response.data.data;
  },
  markAsRead: async (id: string) => {
    const response = await instructorRootApi.patch<{
      data: { id: string; isRead: boolean };
    }>(`/notifications/${id}/read`);
    return response.data.data;
  },
  markAllAsRead: async () => {
    const response = await instructorRootApi.patch<{
      data: { success: boolean };
    }>("/notifications/read-all");
    return response.data.data;
  },
  remove: async (id: string) => {
    const response = await instructorRootApi.delete<{ data: { id: string } }>(
      `/notifications/${id}`,
    );
    return response.data.data;
  },
};
