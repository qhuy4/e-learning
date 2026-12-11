export interface AdminOrder {
  id: string;
  orderCode: string;
  userName: string;
  userEmail: string;
  itemCount: number;
  total: number;
  /** API trả số nguyên theo OrderStatus enum phía BE. */
  status: number;
  createdAt: Date | null;
}

export interface AdminOrderDetail {
  id: string;
  orderCode: string;
  userId: string;
  userName: string;
  userEmail: string;
  couponId: string | null;
  subtotal: number;
  discountAmount: number;
  total: number;
  status: number;
  paidAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  items: AdminOrderItem[];
}

export interface AdminOrderItem {
  id: string;
  courseId: string;
  courseTitle: string;
  courseThumbnail: string | null;
  instructorId: string;
  unitPrice: number;
  discountAmount: number;
  finalPrice: number;
}

/** Trùng với OrderStatus enum phía BE (1, 3, 4, 5, 6). */
export const OrderStatus = {
  PENDING: "1",
  PAID: "3",
  FAILED: "4",
  REFUNDED: "5",
  CANCELLED: "6",
} as const;

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const orderStatusLabel: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: "Chờ thanh toán",
  [OrderStatus.PAID]: "Đã thanh toán",
  [OrderStatus.FAILED]: "Thanh toán thất bại",
  [OrderStatus.REFUNDED]: "Đã hoàn tiền",
  [OrderStatus.CANCELLED]: "Đã hủy",
};

export const orderStatusClassName: Record<OrderStatus, string> = {
  [OrderStatus.PENDING]: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  [OrderStatus.PAID]: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  [OrderStatus.FAILED]: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  [OrderStatus.REFUNDED]: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  [OrderStatus.CANCELLED]: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
};

/** Giá trị fallback khi API trả trạng thái không nằm trong enum. */
const UNKNOWN_STATUS_LABEL = "Không xác định";

export const toOrderStatus = (status: string | number | null | undefined): OrderStatus =>
  String(status) as OrderStatus;

export const getOrderStatusLabel = (status: string | number | null | undefined): string =>
  orderStatusLabel[toOrderStatus(status)] ?? UNKNOWN_STATUS_LABEL;

export const getOrderStatusClassName = (status: string | number | null | undefined): string =>
  orderStatusClassName[toOrderStatus(status)] ?? "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400";

export const orderStatusOptions = Object.entries(orderStatusLabel).map(([value, label]) => ({
  value,
  label,
}));

/** Các trạng thái cho phép chuyển đổi (khớp VALID_TRANSITIONS phía BE). */
export const canCancelOrder = (status: string | number | null | undefined) =>
  toOrderStatus(status) === OrderStatus.PENDING;

export const canRefundOrder = (status: string | number | null | undefined) =>
  toOrderStatus(status) === OrderStatus.PAID;

export function formatOrderAmount(amount: number | null | undefined) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) return "—";
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(amount));
}

export function formatOrderDate(date: Date | string | null, withTime = false) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime && { hour: "2-digit", minute: "2-digit" }),
  });
}
