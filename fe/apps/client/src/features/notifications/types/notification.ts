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
  "payment.succeeded": "Thanh toán thành công",
  "payment.failed": "Thanh toán thất bại",
  "order.refunded": "Hoàn tiền",
  "enrollment.created": "Đăng ký khoá học",
  "enrollment.completed": "Hoàn thành khoá học",
  "review.created": "Đánh giá mới",
  "review.reported": "Báo cáo đánh giá",
  "review_report.resolved": "Báo cáo đã xử lý",
  "review_report.dismissed": "Báo cáo bị bỏ qua",
  "booking.created": "Đặt lịch mới",
  "booking.confirmed": "Đặt lịch đã xác nhận",
  "booking.cancelled": "Đặt lịch đã huỷ",
  "booking.completed": "Buổi học hoàn thành",
  "question.created": "Câu hỏi mới",
  "question.answered": "Câu hỏi đã trả lời",
  "answer.accepted": "Trả lời được chấp nhận",
  "teacher.application_submitted": "Hồ sơ giảng viên mới",
  "teacher.approved": "Giảng viên được duyệt",
  "teacher.rejected": "Giảng viên bị từ chối",
  "payout.created": "Yêu cầu rút tiền",
  "payout.status_changed": "Trạng thái rút tiền",
  "user.blocked": "Tài khoản bị khoá",
  "user.unblocked": "Tài khoản đã mở khoá",
  "achievement.awarded": "Phần thưởng mới",
};
