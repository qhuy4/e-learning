import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";

/**
 * Danh sách notification type — phải khớp với
 * be/src/modules/notifications/domain/enum/notification-type.enum.ts
 */
export const NotificationType = {
  COURSE_APPROVED: "course.approved",
  COURSE_REJECTED: "course.rejected",
  COURSE_SUSPENDED: "course.suspended",
  COURSE_PENDING_REVIEW: "course.pending_review",
  COURSE_REVIEW_CANCELLED: "course.review_cancelled",

  PAYMENT_SUCCEEDED: "payment.succeeded",
  PAYMENT_FAILED: "payment.failed",
  PAYMENT_CANCELLED: "payment.cancelled",
  ORDER_REFUNDED: "order.refunded",
  ORDER_CANCELLED: "order.cancelled",

  ENROLLMENT_CREATED: "enrollment.created",
  ENROLLMENT_COMPLETED: "enrollment.completed",

  REVIEW_CREATED: "review.created",
  REVIEW_REPORTED: "review.reported",
  REVIEW_REPORT_RESOLVED: "review_report.resolved",
  REVIEW_REPORT_DISMISSED: "review_report.dismissed",

  BOOKING_CREATED: "booking.created",
  BOOKING_CONFIRMED: "booking.confirmed",
  BOOKING_CANCELLED: "booking.cancelled",
  BOOKING_REMINDER: "booking.reminder",

  QUESTION_CREATED: "question.created",
  QUESTION_FOLLOWED_UP: "question.followed_up",
  QUESTION_ANSWERED: "question.answered",
  ANSWER_ACCEPTED: "answer.accepted",

  TEACHER_APPLICATION_SUBMITTED: "teacher.application_submitted",
  TEACHER_APPROVED: "teacher.approved",
  TEACHER_REJECTED: "teacher.rejected",

  PAYOUT_CREATED: "payout.created",
  PAYOUT_STATUS_CHANGED: "payout.status_changed",

  USER_BLOCKED: "user.blocked",
  USER_UNBLOCKED: "user.unblocked",

  ACHIEVEMENT_AWARDED: "achievement.awarded",

  BLOG_APPROVED: "blog.approved",
  BLOG_REJECTED: "blog.rejected",
  BLOG_EDITED: "blog.edited",
} as const;

export type NotificationTypeValue =
  (typeof NotificationType)[keyof typeof NotificationType];

/** Nhãn tiếng Việt dùng chung cho cả 3 app (client / instructor / admin). */
export const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  [NotificationType.COURSE_APPROVED]: "Khoá học được duyệt",
  [NotificationType.COURSE_REJECTED]: "Khoá học bị từ chối",
  [NotificationType.COURSE_SUSPENDED]: "Khóa học bị đình chỉ",
  [NotificationType.COURSE_PENDING_REVIEW]: "Khoá học chờ xét duyệt",
  [NotificationType.COURSE_REVIEW_CANCELLED]: "Rút yêu cầu xét duyệt",

  [NotificationType.PAYMENT_SUCCEEDED]: "Thanh toán thành công",
  [NotificationType.PAYMENT_FAILED]: "Thanh toán thất bại",
  [NotificationType.PAYMENT_CANCELLED]: "Thanh toán bị huỷ",
  [NotificationType.ORDER_REFUNDED]: "Hoàn tiền",
  [NotificationType.ORDER_CANCELLED]: "Đơn hàng bị huỷ",

  [NotificationType.ENROLLMENT_CREATED]: "Đăng ký khoá học",
  [NotificationType.ENROLLMENT_COMPLETED]: "Hoàn thành khoá học",

  [NotificationType.REVIEW_CREATED]: "Đánh giá mới",
  [NotificationType.REVIEW_REPORTED]: "Báo cáo đánh giá",
  [NotificationType.REVIEW_REPORT_RESOLVED]: "Báo cáo đã xử lý",
  [NotificationType.REVIEW_REPORT_DISMISSED]: "Báo cáo đã xem xét",

  [NotificationType.BOOKING_CREATED]: "Lịch hẹn mới",
  [NotificationType.BOOKING_CONFIRMED]: "Lịch hẹn xác nhận",
  [NotificationType.BOOKING_CANCELLED]: "Lịch hẹn bị huỷ",
  [NotificationType.BOOKING_REMINDER]: "Nhắc buổi học",

  [NotificationType.QUESTION_CREATED]: "Câu hỏi mới",
  [NotificationType.QUESTION_FOLLOWED_UP]: "Lượt hỏi tiếp",
  [NotificationType.QUESTION_ANSWERED]: "Câu hỏi đã trả lời",
  [NotificationType.ANSWER_ACCEPTED]: "Câu trả lời được chấp nhận",

  [NotificationType.TEACHER_APPLICATION_SUBMITTED]: "Hồ sơ giảng viên mới",
  [NotificationType.TEACHER_APPROVED]: "Hồ sơ giảng viên duyệt",
  [NotificationType.TEACHER_REJECTED]: "Hồ sơ giảng viên bị từ chối",

  [NotificationType.PAYOUT_CREATED]: "Yêu cầu rút tiền",
  [NotificationType.PAYOUT_STATUS_CHANGED]: "Trạng thái rút tiền",

  [NotificationType.USER_BLOCKED]: "Tài khoản bị khoá",
  [NotificationType.USER_UNBLOCKED]: "Tài khoản đã mở khoá",

  [NotificationType.ACHIEVEMENT_AWARDED]: "Phần thưởng mới",

  [NotificationType.BLOG_APPROVED]: "Blog được duyệt",
  [NotificationType.BLOG_REJECTED]: "Blog cần chỉnh sửa",
  [NotificationType.BLOG_EDITED]: "Blog được admin sửa",
};

export function notificationTypeLabel(type: string): string {
  return NOTIFICATION_TYPE_LABELS[type] ?? type;
}

export interface RealtimeNotificationPayload {
  id: string;
  type: string;
  title: string | null;
  body: string | null;
  data: Record<string, unknown> | null;
  actionUrl: string | null;
  entityType: string | null;
  entityId: number | null;
  createdAt: string;
  isRead: boolean;
}

interface UseSocketOptions {
  /** access token (JWT) */
  token: string | null | undefined;
  /** base URL of API (http://localhost:3001) */
  baseUrl: string;
  /** callback khi server push notification mới */
  onNotification?: (payload: RealtimeNotificationPayload) => void;
}

const DEBUG =
  typeof window !== "undefined" &&
  (window as unknown as Record<string, unknown>).__NOTIFICATION_SOCKET_DEBUG ===
    true;

const log = (...args: unknown[]) => {
  if (DEBUG) console.log(...args);
};

/**
 * 1 socket dùng chung cho cả app: nhiều component (bell + trang danh sách)
 * cùng dùng hook sẽ chia sẻ cùng một kết nối, tránh nhân đôi socket.
 */
interface SocketHolder {
  socket: Socket;
  token: string;
  baseUrl: string;
  refs: number;
  listeners: Set<(payload: RealtimeNotificationPayload) => void>;
  statusListeners: Set<(connected: boolean) => void>;
}

let holder: SocketHolder | null = null;

function createHolder(token: string, baseUrl: string): SocketHolder {
  const wsUrl = baseUrl.replace(/^http/, "ws");
  const socket = io(wsUrl, {
    path: "/ws",
    auth: { token },
    transports: ["websocket", "polling"],
    reconnectionDelay: 1500,
    reconnectionDelayMax: 5000,
    // Không reconnect vô hạn khi token hết hạn (server sẽ disconnect).
    reconnectionAttempts: 10,
  });

  const h: SocketHolder = {
    socket,
    token,
    baseUrl,
    refs: 0,
    listeners: new Set(),
    statusListeners: new Set(),
  };

  socket.on("connect", () => {
    log("[notification-socket] connected", socket.id);
    h.statusListeners.forEach((fn) => fn(true));
  });
  socket.on("disconnect", (reason) => {
    log("[notification-socket] disconnected:", reason);
    h.statusListeners.forEach((fn) => fn(false));
  });
  socket.on("connect_error", (err) => {
    log("[notification-socket] connect_error:", err.message);
    h.statusListeners.forEach((fn) => fn(false));
  });
  socket.on("notification.created", (payload: RealtimeNotificationPayload) => {
    h.listeners.forEach((fn) => fn(payload));
  });

  return h;
}

function destroyHolder() {
  if (!holder) return;
  holder.socket.offAny?.();
  holder.socket.disconnect();
  holder.listeners.clear();
  holder.statusListeners.clear();
  holder = null;
}

/**
 * Huỷ socket hiện tại (gọi khi logout) để không giữ kết nối realtime của
 * tài khoản cũ và không đẩy notification cho người dùng mới đăng nhập lại.
 */
export function resetNotificationSocket() {
  destroyHolder();
}

export function useNotificationSocket({
  token,
  baseUrl,
  onNotification,
}: UseSocketOptions) {
  const [connected, setConnected] = useState(false);
  const cbRef = useRef(onNotification);
  cbRef.current = onNotification;

  useEffect(() => {
    if (!token || !baseUrl) return;

    if (holder && (holder.token !== token || holder.baseUrl !== baseUrl)) {
      destroyHolder();
    }

    if (!holder) holder = createHolder(token, baseUrl);
    const active = holder;

    active.refs += 1;
    setConnected(active.socket.connected);

    const listener = (payload: RealtimeNotificationPayload) =>
      cbRef.current?.(payload);
    const statusListener = (next: boolean) => setConnected(next);

    active.listeners.add(listener);
    active.statusListeners.add(statusListener);

    return () => {
      active.listeners.delete(listener);
      active.statusListeners.delete(statusListener);
      active.refs -= 1;
      // Chỉ huỷ khi chính holder này vẫn đang là holder hiện hành và không còn
      // ai dùng. Nếu holder đã bị thay thế (đổi token) thì KHÔNG được đụng vào
      // holder mới, tránh làm rớt kết nối realtime đang chạy (B8).
      if (holder === active && active.refs <= 0) destroyHolder();
    };
  }, [token, baseUrl]);

  return { connected };
}
