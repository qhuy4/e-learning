export type { Notification, NotificationUser, PaginatedNotificationResponse } from "@fe/components/notifications/types";

import { NOTIFICATION_TYPE_LABELS } from "@fe/lib/notifications";

export { NOTIFICATION_TYPE_LABELS };

/** Nhãn tiếng Việt dùng chung (khai báo ở @fe/lib/notifications). */
export const typeLabels: Record<string, string> = NOTIFICATION_TYPE_LABELS;
