import { useSearchParams, Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/shared/lib/axios";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { checkoutService, getApiErrorMessage, isFailedPayment, isOrderAwaitingConfirmation } from "@/features/checkout/services/checkout.service";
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
  const queryClient = useQueryClient();

  const orderId = searchParams.get("orderId");
  const vnpResponseCode = searchParams.get("vnp_ResponseCode");
  const vnpTxnRef = searchParams.get("vnp_TxnRef");
  const isBooking = searchParams.get("type") === "booking";
  const bookingId = searchParams.get("bookingId");

  const displayOrderId = orderId || vnpTxnRef;
  const orderQueryKey = ["payment-order-status", user?.id, displayOrderId];
  const orderQuery = useQuery({
    queryKey: orderQueryKey,
    enabled: !isBooking && isAuthenticated && !!displayOrderId,
    queryFn: () => checkoutService.getOrder(displayOrderId!),
    refetchInterval: (query) => query.state.data?.status === 1 &&
      !isFailedPayment(query.state.data.paymentStatus) ? 3000 : false,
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
  const order = orderQuery.data;
  const previousPaymentFailed = isFailedPayment(order?.paymentStatus);
  const checkoutInterrupted = searchParams.get("status") === "failed" &&
    (!displayOrderId || order?.paymentGateway === "STRIPE");
  const isSuccess = isBooking ? bookingQuery.data?.status === 2 : order?.status === 3;
  const paymentFailed = isBooking ? bookingQuery.data?.status === 0
    : previousPaymentFailed || order?.status === 4 || order?.status === 6 || checkoutInterrupted;
  const isPending = isBooking ? bookingQuery.isLoading || bookingQuery.data?.status === 1
    : !isSuccess && !paymentFailed && (orderQuery.isLoading || order?.status === 1);
  const isUnverified = !isSuccess && !isPending && !paymentFailed;
  const retryPayment = useMutation({
    mutationFn: ({ id, paymentId, gateway }: { id: number; paymentId: number; gateway: string }) =>
      checkoutService.createPayment({ orderId: id, gateway }, `course-retry:${paymentId}`),
    onSuccess: (payment) => {
      if (payment.paymentUrl) {
        window.location.assign(payment.paymentUrl);
        return;
      }
      return queryClient.invalidateQueries({ queryKey: orderQueryKey });
    },
  });

  // Khóa học đang thanh toán (CheckoutPage ghi lại khi tạo đơn — chỉ dùng cho hiển thị)
  let lastCheckout: LastCheckout | null = null;
  try {
    const raw = sessionStorage.getItem("piemind:lastCheckout");
    if (raw) lastCheckout = JSON.parse(raw) as LastCheckout;
  } catch {
    lastCheckout = null;
  }

  const courseSlug = order?.items?.[0]?.courseSlug || lastCheckout?.slug || null;
  const courseTitle = order?.items?.[0]?.courseTitle || lastCheckout?.title;
  const canContinuePayment = order?.status === 1 && !isOrderAwaitingConfirmation(order);
  const retryDetails = order?.status === 1 && previousPaymentFailed && order.paymentId &&
    (order.paymentGateway === "VNPAY" || order.paymentGateway === "STRIPE")
    ? { id: order.id, paymentId: order.paymentId, gateway: order.paymentGateway }
    : null;
  let lastBooking: LastBookingCheckout | null = null;
  try {
    const raw = sessionStorage.getItem("piemind:lastBookingCheckout");
    if (raw) lastBooking = JSON.parse(raw) as LastBookingCheckout;
  } catch {
    lastBooking = null;
  }

  if (String(lastBooking?.bookingId) !== bookingId) lastBooking = null;
  const bookingAmount = bookingQuery.data?.amount ?? null;
  const displayAmount = isBooking ? bookingAmount : (orderQuery.data?.total ?? null);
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
                  : canContinuePayment
                    ? "Đơn hàng chưa được thanh toán. Bạn có thể mở lại cổng thanh toán của đơn này."
                    : "Hệ thống đang kiểm tra giao dịch trước khi cho phép thanh toán tiếp."
              : isUnverified
                ? isBooking ? "Chưa thể xác minh thanh toán. Vui lòng đăng nhập và kiểm tra trong Lịch hẹn của tôi."
                  : "Không thể xác minh trạng thái đơn hàng. Vui lòng đăng nhập và kiểm tra lại đơn hàng của bạn."
              : isBooking
                ? "Giao dịch chưa hoàn tất nên khung giờ chưa được xác nhận. Bạn có thể chọn lại một lịch học khác."
                : "Giao dịch chưa hoàn tất. Bạn có thể thử thanh toán lại."}
          </p>

          {/* Thông tin đơn hàng */}
          {(displayOrderId || displayAmount !== null || courseTitle || isBooking) && (
            <div className="mt-6 divide-y divide-border overflow-hidden rounded-xl border border-border bg-muted text-left">
              {(isBooking ? bookingReference : displayOrderId) && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="text-muted-foreground">{isBooking ? "Mã lịch hẹn" : "Mã đơn hàng"}</span>
                  <span className="font-mono font-bold text-foreground">
                    #{isBooking ? bookingReference : displayOrderId}
                  </span>
                </div>
              )}
              {displayAmount !== null && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="text-muted-foreground">Số tiền</span>
                  <span className="font-bold text-foreground">
                    {isFreeBooking ? "Miễn phí" : formatCurrency(displayAmount)}
                  </span>
                </div>
              )}
              {isBooking && lastBooking?.instructorName && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="text-muted-foreground">Giảng viên</span>
                  <span className="font-semibold text-foreground">{lastBooking.instructorName}</span>
                </div>
              )}
              {!isBooking && courseTitle && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="shrink-0 text-muted-foreground">Khóa học</span>
                  <span className="line-clamp-1 font-semibold text-foreground">
                    {courseTitle}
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
          {retryDetails && retryPayment.isError && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {getApiErrorMessage(retryPayment.error, "Chưa thể thanh toán lại. Vui lòng thử lại.")}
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
            ) : retryDetails || courseSlug || (isPending && order) ? (
              <>
                {retryDetails ? (
                  <Button
                    className="h-11 flex-1 rounded-xl text-sm font-semibold"
                    disabled={retryPayment.isPending}
                    onClick={() => retryPayment.mutate(retryDetails)}
                  >
                    <RefreshCcw className={`size-4${retryPayment.isPending ? " animate-spin" : ""}`} />
                    {retryPayment.isPending ? "Đang mở cổng thanh toán" : "Thử thanh toán lại"}
                  </Button>
                ) : (canContinuePayment || paymentFailed) && courseSlug ? (
                  <Link to={`/checkout/${courseSlug}`} className="flex-1">
                    <Button className="h-11 w-full rounded-xl text-sm font-semibold">
                      <RefreshCcw className="size-4" />
                      {canContinuePayment ? "Tiếp tục thanh toán" : "Về trang thanh toán"}
                    </Button>
                  </Link>
                ) : isPending && order ? (
                  <Button className="h-11 flex-1 rounded-xl text-sm font-semibold" disabled={orderQuery.isFetching} onClick={() => { void orderQuery.refetch(); }}>
                    <RefreshCcw className="size-4" />
                    Kiểm tra lại trạng thái
                  </Button>
                ) : null}
                {courseSlug && (
                  <Link to={`/courses/${courseSlug}`} className="flex-1">
                    <Button variant="outline" className="h-11 w-full rounded-xl text-sm font-semibold">
                      <ArrowLeft className="size-4" />
                      Quay lại khóa học
                    </Button>
                  </Link>
                )}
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
