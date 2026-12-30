import { CourseStatus } from '@/features/courses/types/course.enums';
import { useState, useEffect, useRef } from "react";
import { Link, Navigate, useLocation, useParams, useNavigate } from "react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Loader2, Lock, ArrowLeft, Star, Users, CreditCard } from "lucide-react";
import { Button } from "@fe/components/ui/button";
import {
  checkoutService,
  getApiErrorMessage,
  isFailedPayment,
  isOrderAwaitingConfirmation,
  type CouponValidationResult,
} from "@/features/checkout/services/checkout.service";
import { usePendingCourseOrder } from "@/features/checkout/hooks/use-pending-course-order";
import { OrderSummary } from "@/features/checkout/components/OrderSummary";
import { VoucherSelect } from "@/features/checkout/components/VoucherSelect";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { studentLoginPath } from "@/features/auth/utils/student-login-path";
import { formatCurrency } from "@fe/lib/utils";
import { isValidCoursePrice, isValidVnpayCheckoutAmount, VNPAY_AMOUNT_MESSAGE } from "@fe/lib/vnd-pricing";

const levelLabels: Record<number, string> = {
  1: "Cơ bản",
  2: "Trung bình",
  3: "Nâng cao",
};

export const CheckoutPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const requestKeys = useRef(new Map<string, string>());
  const [appliedCoupon, setAppliedCoupon] =
    useState<CouponValidationResult | null>(null);

  // Đổi khóa học → bỏ mã giảm giá đã chọn
  useEffect(() => {
    setAppliedCoupon(null);
  }, [slug]);

  const { data: course, isLoading } = useQuery({
    queryKey: ["checkout-course", slug],
    queryFn: () => checkoutService.getCourseBySlug(slug!),
    enabled: !!slug,
  });

  const pendingOrderQuery = usePendingCourseOrder(course?.id ? Number(course.id) : undefined, isAuthenticated ? user?.id : undefined);
  const pendingOrder = pendingOrderQuery.data;
  const paymentInProgress = pendingOrder?.paymentStatus === 1 || pendingOrder?.paymentStatus === 2;
  const awaitingConfirmation = pendingOrder && isOrderAwaitingConfirmation(pendingOrder);
  const resumingStripePayment = paymentInProgress && pendingOrder?.paymentGateway === "STRIPE";
  const gateway = resumingStripePayment ? "STRIPE" : "VNPAY";

  const price = Number(pendingOrder?.subtotal ?? course?.price ?? 0);
  const isFree = price === 0;
  const discount = pendingOrder ? Number(pendingOrder.discountAmount) : isFree
    ? 0
    : Math.min(appliedCoupon?.discountAmount ?? 0, price);
  const finalPrice = Number(pendingOrder?.total ?? Math.max(0, price - discount));
  const priceError = !isValidCoursePrice(price)
    ? "Học phí khóa học hiện chưa hợp lệ. Bạn có thể ghi danh khi học phí được cập nhật."
    : gateway === "VNPAY" && !isValidVnpayCheckoutAmount(finalPrice)
      ? VNPAY_AMOUNT_MESSAGE
      : null;

  const orderMutation = useMutation({
    mutationFn: async () => {
      if (!course) throw new Error("Không có khóa học để thanh toán");
      if (priceError) throw new Error(priceError);
      const requestKey = (scope: string) => {
        const storageKey = `piemind:checkout:${user?.id}:${scope}`;
        const local = requestKeys.current.get(storageKey);
        if (local) return local;
        let key: string = crypto.randomUUID();
        try {
          key = sessionStorage.getItem(storageKey) ?? key;
          sessionStorage.setItem(storageKey, key);
        } catch {
          // Keep the same key for retries within this page.
        }
        requestKeys.current.set(storageKey, key);
        return key;
      };

      // Ghi nhớ khóa học đang thanh toán cho trang kết quả (chỉ dùng để hiển thị CTA)
      try {
        sessionStorage.setItem(
          "piemind:lastCheckout",
          JSON.stringify({ slug: course.slug, title: course.title }),
        );
      } catch {
        // sessionStorage bị chặn — trang kết quả tự ẩn nút liên quan
      }

      const couponId = !isFree && appliedCoupon ? appliedCoupon.id : undefined;
      const order = pendingOrder ?? await checkoutService.createOrder({
        couponId,
        items: [
          {
            courseId: Number(course.id),
          },
        ],
      }, requestKey(`order:${course.id}:${couponId ?? "none"}`));

      const orderTotal = Number(order.total);
      if (!Number.isFinite(orderTotal) || orderTotal < 0) {
        throw new Error('Không xác định được số tiền của đơn hàng.');
      }
      if (orderTotal === 0) return { orderId: Number(order.id) };
      if (gateway === "VNPAY" && !isValidVnpayCheckoutAmount(orderTotal)) {
        throw new Error(VNPAY_AMOUNT_MESSAGE);
      }

      const paymentScope = `payment:${order.id}:${gateway}`;
      const payload = {
        orderId: Number(order.id),
        gateway,
        description: `Thanh toan khoa hoc: ${course.title}`,
      };
      const clearPaymentKey = () => {
        const key = `piemind:checkout:${user?.id}:${paymentScope}`;
        requestKeys.current.delete(key);
        try { sessionStorage.removeItem(key); } catch { /* in-memory key already cleared */ }
      };

      let payment = await checkoutService.createPayment(payload, requestKey(paymentScope));
      if (gateway === "VNPAY" && isFailedPayment(payment.status)) {
        clearPaymentKey();
        payment = await checkoutService.createPayment(payload, requestKey(paymentScope));
      }

      if (isFailedPayment(payment.status)) {
        clearPaymentKey();
        throw new Error("Giao dịch trước chưa thành công. Vui lòng bấm thanh toán lại.");
      }

      return payment;
    },
    onSuccess: (payment) => {
      if (payment.paymentUrl) {
        window.location.href = payment.paymentUrl;
      } else {
        navigate(`/payment/result?orderId=${payment.orderId}`);
      }
    },
    onError: () => { void pendingOrderQuery.refetch(); },
  });

  if (!isAuthenticated) return <Navigate to={studentLoginPath(location)} replace />;

  if (slug && (isLoading || pendingOrderQuery.isLoading)) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-piemind-pink" />
      </div>
    );
  }

  if (Number(course?.status) === CourseStatus.SUSPENDED) {
    return <p className="mx-auto max-w-5xl p-6 text-sm text-muted-foreground">Khóa học hiện đã ngừng mở bán.</p>;
  }

  if (!course) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <p className="text-muted-foreground">Khóa học không tồn tại.</p>
      </div>
    );
  }

  const errorMessage = orderMutation.isError
    ? getApiErrorMessage(
        orderMutation.error,
        isFree
          ? "Đăng ký thất bại. Vui lòng thử lại."
          : "Có lỗi xảy ra. Vui lòng thử lại.",
      )
    : null;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 dark:bg-background pt-5 pb-10 lg:pt-6 lg:pb-14">
      <div className="mx-auto w-full max-w-6xl px-4">
        {/* Header 1 dòng: Quay lại | Tiêu đề ......... trạng thái bảo mật */}
        <div className="mb-5 flex items-center gap-3 lg:mb-6">
          <button
            onClick={() => navigate(-1)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            Quay lại
          </button>
          <span aria-hidden className="h-5 w-px shrink-0 bg-border" />
          <h1 className="min-w-0 truncate text-xl font-extrabold tracking-tight text-foreground sm:text-2xl lg:text-3xl">
            {isFree ? "Đăng ký khóa học" : "Thanh toán"}
          </h1>
          {!isFree && (
            <span className="ml-auto hidden shrink-0 items-center gap-1.5 text-xs font-semibold text-muted-foreground sm:inline-flex">
              <Lock className="w-3.5 h-3.5" />
              Thanh toán bảo mật
            </span>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-5 lg:gap-8 items-start">
          {/* LEFT — một khối thống nhất, chia section bằng đường kẻ mảnh */}
          <div className="lg:col-span-3 bg-card border border-border rounded-2xl divide-y divide-border overflow-hidden">
            {/* Khóa học */}
            <div className="p-5 sm:p-6">
              <div className="flex gap-4 sm:gap-5">
                <div className="relative w-36 h-24 rounded-xl overflow-hidden bg-muted shrink-0 hidden sm:flex items-center justify-center">
                  <span className="text-xs text-muted-foreground">Không có ảnh</span>
                  {course.thumbnail && (
                    <img
                      src={course.thumbnail}
                      alt={course.title}
                      className="absolute inset-0 w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-piemind-pink bg-piemind-pink/10 border border-piemind-pink/20 rounded-full px-2.5 py-0.5 mb-2">
                    {levelLabels[course.level ?? 0] || "Khóa học"}
                  </span>
                  <h2 className="font-bold text-foreground text-base sm:text-lg leading-snug line-clamp-2">
                    {course.title}
                  </h2>
                  {course.instructor?.headline && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-1">
                      {course.instructor.headline}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-muted-foreground">
                    {typeof course.instructor?.name === "string" &&
                      course.instructor.name && (
                        <span className="font-medium">
                          Giảng viên: {course.instructor.name}
                        </span>
                      )}
                    {course.statistics?.studentCount != null &&
                      course.statistics.studentCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {course.statistics.studentCount} học viên
                        </span>
                      )}
                    {course.statistics?.averageRating != null &&
                      course.statistics.averageRating > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-500">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          {Number(course.statistics.averageRating).toFixed(1)}
                        </span>
                      )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-lg font-extrabold text-foreground">
                    {isFree ? "Miễn phí" : formatCurrency(price)}
                  </span>
                </div>
              </div>
            </div>

            {/* Phương thức thanh toán */}
            {!isFree && !awaitingConfirmation && !resumingStripePayment && (
              <div className="p-5 sm:p-6">
                <h3 className="mb-3 text-base font-bold text-foreground">Phương thức thanh toán</h3>
                <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-4">
                  <CreditCard aria-hidden="true" className="size-5 shrink-0 text-piemind-pink" />
                  <span className="text-sm font-semibold text-foreground">VNPay</span>
                </div>
              </div>
            )}

            {/* Mã giảm giá */}
            {pendingOrder ? (
              <p className="p-5 text-sm text-muted-foreground sm:p-6">
                Bạn đang tiếp tục thanh toán đơn #{pendingOrder.id}.{discount > 0 && " Ưu đãi đã áp dụng được giữ trong tổng tiền."}
              </p>
            ) : !isFree && (
              <div className="p-5 sm:p-6">
                <VoucherSelect
                  key={course.id}
                  courseId={Number(course.id)}
                  amount={price}
                  selected={appliedCoupon}
                  onSelect={setAppliedCoupon}
                />
              </div>
            )}
          </div>

          {/* RIGHT — Order Summary nổi bật (sticky) */}
          <div className="lg:col-span-2">
            <div className="lg:sticky lg:top-24">
              <OrderSummary
                course={course}
                subtotal={price}
                discount={discount}
                couponCode={appliedCoupon?.code}
              >
                {(priceError || errorMessage) && (
                  <div role="alert" className="p-3.5 bg-destructive/10 text-destructive text-sm font-medium rounded-xl border border-destructive/20">
                    {priceError ?? errorMessage}
                  </div>
                )}

                {awaitingConfirmation && pendingOrder ? (
                  <Link to={`/payment/result?orderId=${pendingOrder.id}`} className="flex h-14 items-center justify-center rounded-xl bg-primary px-4 font-bold text-primary-foreground">
                    Xem trạng thái giao dịch
                  </Link>
                ) : isFree ? (
                  <Button
                    onClick={() => orderMutation.mutate()}
                    disabled={orderMutation.isPending || !!priceError}
                    className="w-full h-14 rounded-xl text-base font-bold hover:bg-[#EA6B6B]"
                  >
                    {orderMutation.isPending ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="size-4 animate-spin" />
                        Đang đăng ký...
                      </span>
                    ) : (
                      "Đăng ký miễn phí"
                    )}
                  </Button>
                ) : (
                  <Button
                    onClick={() => orderMutation.mutate()}
                    disabled={orderMutation.isPending || !!priceError}
                    className="w-full h-14 rounded-xl text-base font-bold hover:bg-[#EA6B6B]"
                  >
                    {orderMutation.isPending ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="size-4 animate-spin" />
                        Đang xử lý...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Lock className="size-4" />
                        {finalPrice > 0
                          ? pendingOrder
                            ? `${isFailedPayment(pendingOrder.paymentStatus) ? "Thử thanh toán lại" : "Tiếp tục thanh toán"} · ${formatCurrency(finalPrice)}`
                            : `Thanh toán ${formatCurrency(finalPrice)}`
                          : "Đăng ký miễn phí"}
                      </span>
                    )}
                  </Button>
                )}

                <p className="text-center text-xs text-muted-foreground">
                  Bằng việc thanh toán, bạn đồng ý với điều khoản sử dụng của
                  E-Learning
                </p>
              </OrderSummary>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
