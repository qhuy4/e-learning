import type {
  PaginatedNotificationResponse,
  Notification,
} from "../types/notification";
import { adminApi, adminRootApi } from "@/shared/lib/axios.ts";

export const notificationService = {
  // ===== Quản trị: xem tất cả notification của hệ thống =====
  list: async (params: {
    page: number;
    limit: number;
    type?: string;
    isRead?: boolean;
    keyword?: string;
  }): Promise<PaginatedNotificationResponse> => {
    const response = await adminApi.get<PaginatedNotificationResponse>("/notifications", { params });
    return response.data;
  },

  getById: async (id: string): Promise<Notification> => {
    const response = await adminApi.get(`/notifications/${id}`);
    return response.data.data;
  },

  // ===== Cá nhân admin =====
  unreadCount: async (): Promise<{ count: number }> => {
    const response = await adminRootApi.get("/notifications/unread-count");
    return response.data.data;
  },

  listMine: async (params: {
    page: number;
    limit: number;
    type?: string;
    isRead?: boolean;
    keyword?: string;
  }): Promise<PaginatedNotificationResponse> => {
    const response = await adminRootApi.get("/notifications", { params });
    return response.data;
  },

  markAsRead: async (id: string): Promise<{ id: string; isRead: boolean; readAt: string }> => {
    const response = await adminRootApi.patch(`/notifications/${id}/read`);
    return response.data.data;
  },

  markAllAsRead: async (): Promise<{ success: boolean }> => {
    const response = await adminRootApi.patch("/notifications/read-all");
    return response.data.data;
  },

  remove: async (id: string): Promise<{ id: string }> => {
    const response = await adminRootApi.delete(`/notifications/${id}`);
    return response.data.data;
  },
};
