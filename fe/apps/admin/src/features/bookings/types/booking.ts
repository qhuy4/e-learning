export const BookingStatus = {
  CANCELLED: 0,
  PENDING: 1,
  CONFIRMED: 2,
} as const;

export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];

export const BookingPaymentStatus = {
  PAID: 2,
} as const;

export interface Booking {
  id: number;
  studentId: number;
  studentName: string;
  studentEmail: string;
  instructorId: number;
  instructorName: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  paymentStatus: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedBookingResponse {
  data: Booking[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const bookingStatusLabel: Record<BookingStatus, string> = {
  [BookingStatus.PENDING]: "Chờ xác nhận",
  [BookingStatus.CONFIRMED]: "Đã xác nhận",
  [BookingStatus.CANCELLED]: "Đã hủy",
};

export const bookingStatusColor: Record<BookingStatus, string> = {
  [BookingStatus.PENDING]: "bg-yellow-100 text-yellow-800",
  [BookingStatus.CONFIRMED]: "bg-green-100 text-green-800",
  [BookingStatus.CANCELLED]: "bg-red-100 text-red-800",
};
