import { createColumnHelper } from "@tanstack/react-table";
import type { DataTableFeatures } from "@/components/common/data-table/data-table-features";
import { Badge } from "@fe/components/ui/badge";
import { NOTIFICATION_TYPE_LABELS, NotificationType } from "@fe/lib/notifications";
import type { Notification } from "../types/notification";

const column = createColumnHelper<DataTableFeatures, Notification>();

/** Nhãn loại thông báo dùng chung cho cả 3 app. */
const typeLabels: Record<string, string> = NOTIFICATION_TYPE_LABELS;

const GREEN = "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
const RED = "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
const BLUE = "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";
const YELLOW = "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400";
const ORANGE = "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400";
const PURPLE = "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400";

const typeClassName: Record<string, string> = {
  [NotificationType.COURSE_APPROVED]: GREEN,
  [NotificationType.COURSE_REJECTED]: RED,
  [NotificationType.COURSE_PENDING_REVIEW]: YELLOW,
  [NotificationType.COURSE_REVIEW_CANCELLED]: ORANGE,

  [NotificationType.PAYMENT_SUCCEEDED]: GREEN,
  [NotificationType.PAYMENT_FAILED]: RED,
  [NotificationType.PAYMENT_CANCELLED]: RED,
  [NotificationType.ORDER_REFUNDED]: BLUE,
  [NotificationType.ORDER_CANCELLED]: RED,

  [NotificationType.ENROLLMENT_CREATED]: BLUE,
  [NotificationType.ENROLLMENT_COMPLETED]: GREEN,

  [NotificationType.REVIEW_CREATED]: YELLOW,
  [NotificationType.REVIEW_REPORTED]: ORANGE,
  [NotificationType.REVIEW_REPORT_RESOLVED]: GREEN,
  [NotificationType.REVIEW_REPORT_DISMISSED]: ORANGE,

  [NotificationType.BOOKING_CREATED]: BLUE,
  [NotificationType.BOOKING_CONFIRMED]: GREEN,
  [NotificationType.BOOKING_CANCELLED]: RED,
  [NotificationType.BOOKING_REMINDER]: YELLOW,

  [NotificationType.QUESTION_CREATED]: YELLOW,
  [NotificationType.QUESTION_ANSWERED]: BLUE,
  [NotificationType.ANSWER_ACCEPTED]: GREEN,

  [NotificationType.TEACHER_APPLICATION_SUBMITTED]: YELLOW,
  [NotificationType.TEACHER_APPROVED]: GREEN,
  [NotificationType.TEACHER_REJECTED]: RED,

  [NotificationType.PAYOUT_CREATED]: ORANGE,
  [NotificationType.PAYOUT_STATUS_CHANGED]: BLUE,

  [NotificationType.USER_BLOCKED]: RED,
  [NotificationType.USER_UNBLOCKED]: GREEN,

  [NotificationType.ACHIEVEMENT_AWARDED]: PURPLE,

  [NotificationType.BLOG_APPROVED]: GREEN,
  [NotificationType.BLOG_REJECTED]: RED,
  [NotificationType.BLOG_EDITED]: BLUE,
};

export const notificationColumns = [
  column.accessor("isRead", {
    header: "",
    cell: (info) => {
      const v = info.getValue();
      return v ? null : <span className="inline-block h-2 w-2 rounded-full bg-blue-500" />;
    },
  }),
  column.accessor("type", {
    header: "Loại",
    cell: (info) => {
      const v = info.getValue();
      const label = typeLabels[v] || v;
      const className = typeClassName[v] || "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400";
      return <Badge variant="outline" className={className}>{label}</Badge>;
    },
  }),
  column.accessor("title", {
    header: "Tiêu đề",
    cell: (info) => info.getValue() || "—",
  }),
  column.accessor("body", {
    header: "Nội dung",
    cell: (info) => {
      const v = info.getValue();
      if (!v) return "—";
      return v.length > 60 ? v.substring(0, 60) + "..." : v;
    },
  }),
  column.accessor("user", {
    header: "Người nhận",
    cell: (info) => info.getValue()?.name || "—",
  }),
  column.accessor("createdAt", {
    header: "Ngày tạo",
    cell: (info) => {
      const v = info.getValue();
      if (!v) return "—";
      return new Date(v).toLocaleDateString("vi-VN");
    },
  }),
];

export { typeLabels, typeClassName };
