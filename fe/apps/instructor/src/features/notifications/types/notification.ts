export interface NotificationUser {
  id: number;
  name: string;
  email?: string;
}

export interface Notification {
  id: string;
  type: string;
  title: string | null;
  body: string | null;
  data: Record<string, unknown> | null;
  notifiableType: string;
  notifiableId: number;
  isRead: boolean;
  readAt: string | null;
  actionUrl: string | null;
  entityType: string | null;
  entityId: number | null;
  createdAt: string;
  updatedAt?: string;
  user?: NotificationUser;
}

export interface PaginatedNotificationResponse {
  data: Notification[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const typeLabels: Record<string, string> = {
  "course.approved": "Khoá học được duyệt",
  "course.rejected": "Khoá học bị từ chối",
  "course.pending_review": "Khoá học chờ duyệt",
  "review.created": "Đánh giá mới",
  "booking.created": "Đặt lịch mới",
  "booking.confirmed": "Đặt lịch đã xác nhận",
  "booking.cancelled": "Đặt lịch đã huỷ",
  "booking.completed": "Buổi học hoàn thành",
  "question.created": "Câu hỏi mới",
  "answer.accepted": "Trả lời được chấp nhận",
  "teacher.approved": "Hồ sơ giảng viên được duyệt",
  "teacher.rejected": "Hồ sơ giảng viên bị từ chối",
  "payout.created": "Yêu cầu rút tiền",
  "payout.status_changed": "Trạng thái rút tiền",
  "enrollment.completed": "Học viên hoàn thành khoá học",
};
