import { useSearchParams, Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/lib/axios";
import { useAuth } from "@/features/auth/hooks/use-auth";
import {
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  RefreshCcw,
  GraduationCap,
  Home,
  BookOpen,
  CalendarDays,
} from "lucide-react";
import { Button } from "@fe/components/ui/button";
import { formatCurrency } from "@fe/lib/utils";

interface LastCheckout {
  slug?: string | null;
  title?: string | null;
}

interface LastBookingCheckout {
  bookingId?: number;
  instructorName?: string;
}

export const PaymentResultPage = () => {
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated } = useAuth();

  const status = searchParams.get("status");
  const orderId = searchParams.get("orderId");
  const vnpResponseCode = searchParams.get("vnp_ResponseCode");
  const vnpTxnRef = searchParams.get("vnp_TxnRef");
  const vnpAmount = searchParams.get("vnp_Amount");
  const isBooking = searchParams.get("type") === "booking";
  const bookingId = searchParams.get("bookingId");

  const displayOrderId = orderId || vnpTxnRef;
  const displayAmount = vnpAmount ? Number(vnpAmount) / 100 : null;
  const orderQuery = useQuery({
    queryKey: ["payment-order-status", displayOrderId],
    enabled: !isBooking && !!displayOrderId,
    queryFn: async () => {
      const { data } = await api.get(`/orders/my/${displayOrderId}`);
      return data.data as { status: number; paymentStatus?: number; total: number };
    },
    refetchInterval: (query) => query.state.data?.status === 1 &&
      ![4, 5].includes(query.state.data.paymentStatus ?? 0) ? 3000 : false,
  });
  const bookingQuery = useQuery({
    queryKey: ["payment-booking-status", user?.id, bookingId],
    enabled: isBooking && isAuthenticated && !!bookingId,
    queryFn: async () => {
      const { data } = await api.get(`/bookings/${bookingId}/payment-status`);
      return (data.data ?? data) as { status: 0 | 1 | 2; amount: number };
    },
    refetchInterval: (query) => query.state.data?.status === 1 ? 3000 : false,
  });
  const isSuccess = isBooking ? bookingQuery.data?.status === 2 : Number(orderQuery.data?.status) === 3;
  const paymentFailed = isBooking ? bookingQuery.data?.status === 0
    : [4, 5].includes(orderQuery.data?.paymentStatus ?? 0) || status === "failed";
  const isPending = isBooking ? bookingQuery.isLoading || bookingQuery.data?.status === 1
    : !isSuccess && !paymentFailed && (orderQuery.isLoading || orderQuery.data?.status === 1);
  const isUnverified = !isSuccess && !isPending && !paymentFailed;

  // Khóa học đang thanh toán (CheckoutPage ghi lại khi tạo đơn — chỉ dùng cho hiển thị)
  let lastCheckout: LastCheckout | null = null;
  try {
    const raw = sessionStorage.getItem("piemind:lastCheckout");
    if (raw) lastCheckout = JSON.parse(raw) as LastCheckout;
  } catch {
    lastCheckout = null;
  }

  const courseSlug = lastCheckout?.slug || null;
  let lastBooking: LastBookingCheckout | null = null;
  try {
    const raw = sessionStorage.getItem("piemind:lastBookingCheckout");
    if (raw) lastBooking = JSON.parse(raw) as LastBookingCheckout;
  } catch {
    lastBooking = null;
  }

  if (String(lastBooking?.bookingId) !== bookingId) lastBooking = null;
  const bookingAmount = bookingQuery.data?.amount ?? null;
  const isFreeBooking = isSuccess && isBooking && bookingAmount === 0;
  const bookingReference = bookingId;

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50 dark:bg-background px-4 py-12">
      <div className="w-full max-w-lg animate-in fade-in-0 slide-in-from-bottom-2 duration-500">
        {/* Card trung tâm */}
        <div className="rounded-2xl border border-border bg-card p-7 text-center shadow-[0_4px_20px_rgba(15,23,42,0.06)] sm:p-10">
          {/* Icon trạng thái */}
          <div
            className={`mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full animate-in fade-in-0 zoom-in-95 duration-500 ${
              isSuccess
                ? "bg-emerald-50 text-emerald-500 ring-4 ring-emerald-100"
                : "bg-amber-50 text-amber-500 ring-4 ring-amber-100"
            }`}
          >
            {isSuccess ? (
              <CheckCircle2 className="h-10 w-10" />
            ) : (
              <AlertTriangle className="h-10 w-10" />
            )}
          </div>

          {/* Tiêu đề + thông báo */}
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            {isFreeBooking ? "Đặt lịch thành công!" : isSuccess ? "Thanh toán thành công!" : isPending ? "Đang xác nhận thanh toán" : isUnverified ? "Chưa xác minh được thanh toán" : "Thanh toán chưa hoàn tất"}
          </h1>
          <p className="mx-auto mt-2.5 max-w-sm text-sm leading-relaxed text-muted-foreground sm:text-base">
            {isSuccess
              ? isBooking
                ? "Buổi học 1:1 đã được xác nhận. Phòng học trực tuyến sẽ có trong Lịch hẹn của bạn."
                : "Thanh toán đã được ghi nhận. Bạn có thể kiểm tra khóa học trong tài khoản."
              : isPending
                ? isBooking ? "Hệ thống đang đối soát với VNPay. Bạn có thể theo dõi trong Lịch hẹn của tôi."
                  : "Hệ thống đang kiểm tra trạng thái đơn hàng. Vui lòng đợi hoặc kiểm tra lại trong khóa học của tôi."
              : isUnverified
                ? isBooking ? "Chưa thể xác minh thanh toán. Vui lòng đăng nhập và kiểm tra trong Lịch hẹn của tôi."
                  : "Không thể xác minh trạng thái đơn hàng. Vui lòng đăng nhập và kiểm tra lại đơn hàng của bạn."
              : isBooking
                ? "Giao dịch chưa hoàn tất nên khung giờ chưa được xác nhận. Bạn có thể chọn lại một lịch học khác."
                : "Giao dịch chưa hoàn tất. Bạn có thể thử lại hoặc chọn phương thức thanh toán khác."}
          </p>

          {/* Thông tin đơn hàng */}
          {(displayOrderId || displayAmount || (isSuccess && lastCheckout?.title) || isBooking) && (
            <div className="mt-6 divide-y divide-border overflow-hidden rounded-xl border border-border bg-muted text-left">
              {(isBooking ? bookingReference : displayOrderId) && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="text-muted-foreground">{isBooking ? "Mã lịch hẹn" : "Mã đơn hàng"}</span>
                  <span className="font-mono font-bold text-foreground">
                    #{isBooking ? bookingReference : displayOrderId}
                  </span>
                </div>
              )}
              {(isBooking ? bookingAmount : displayAmount) !== null && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="text-muted-foreground">Số tiền</span>
                  <span className="font-bold text-foreground">
                    {isFreeBooking ? "Miễn phí" : formatCurrency(isBooking ? bookingAmount! : displayAmount!)}
                  </span>
                </div>
              )}
              {isBooking && lastBooking?.instructorName && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="text-muted-foreground">Giảng viên</span>
                  <span className="font-semibold text-foreground">{lastBooking.instructorName}</span>
                </div>
              )}
              {!isBooking && isSuccess && lastCheckout?.title && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="shrink-0 text-muted-foreground">Khóa học</span>
                  <span className="line-clamp-1 font-semibold text-foreground">
                    {lastCheckout.title}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Mã giao dịch gateway (khi thất bại) */}
          {!isSuccess && vnpResponseCode && vnpResponseCode !== "00" && (
            <p className="mt-3 font-mono text-xs text-muted-foreground">
              Mã giao dịch: {vnpResponseCode}
            </p>
          )}

          {/* Hành động */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            {isSuccess ? (
              isBooking ? (
                <Link to="/my-bookings" className="flex-1">
                  <Button className="h-11 w-full rounded-xl text-sm font-semibold">
                    <CalendarDays className="size-4" />
                    Xem lịch hẹn của tôi
                  </Button>
                </Link>
              ) : <>
                {courseSlug && (
                  <Link to={`/learning/${courseSlug}`} className="flex-1">
                    <Button className="h-11 w-full rounded-xl text-sm font-semibold">
                      <GraduationCap className="size-4" />
                      Bắt đầu học
                    </Button>
                  </Link>
                )}
                <Link to="/my-courses" className="flex-1">
                  <Button
                    variant={courseSlug ? "outline" : undefined}
                    className="h-11 w-full rounded-xl text-sm font-semibold"
                  >
                    <BookOpen className="size-4" />
                    Khóa học của tôi
                  </Button>
                </Link>
              </>
            ) : isBooking ? (
              <Link to={isPending || isUnverified ? "/my-bookings" : "/instructors"} className="flex-1">
                <Button className="h-11 w-full rounded-xl text-sm font-semibold">
                  <RefreshCcw className="size-4" />
                  {isPending || isUnverified ? "Xem lịch hẹn của tôi" : "Chọn lại lịch học"}
                </Button>
              </Link>
            ) : courseSlug ? (
              <>
                <Link to={`/checkout/${courseSlug}`} className="flex-1">
                  <Button className="h-11 w-full rounded-xl text-sm font-semibold">
                    <RefreshCcw className="size-4" />
                    Thử thanh toán lại
                  </Button>
                </Link>
                <Link to={`/courses/${courseSlug}`} className="flex-1">
                  <Button
                    variant="outline"
                    className="h-11 w-full rounded-xl text-sm font-semibold"
                  >
                    <ArrowLeft className="size-4" />
                    Quay lại khóa học
                  </Button>
                </Link>
              </>
            ) : (
              <Link to="/" className="flex-1">
                <Button className="h-11 w-full rounded-xl text-sm font-semibold">
                  <Home className="size-4" />
                  Về trang chủ
                </Button>
              </Link>
            )}
          </div>

          {/* Link phụ */}
          {(isSuccess || courseSlug) && (
            <div className="mt-5">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-piemind-pink"
              >
                <Home className="w-3.5 h-3.5" />
                Về trang chủ
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
