import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Ban, CircleDollarSign, Ticket } from "lucide-react";
import { Button } from "@fe/components/ui/button.tsx";
import { Badge } from "@fe/components/ui/badge.tsx";
import { Skeleton } from "@fe/components/ui/skeleton.tsx";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useAdminOrder, useUpdateOrderStatus } from "@/features/orders/hooks/use-admin-order";
import {
    OrderStatus,
    canCancelOrder,
    canRefundOrder,
    formatOrderAmount,
    formatOrderDate,
    getOrderStatusClassName,
    getOrderStatusLabel,
} from "@/features/orders/types/admin-order";
import { toast } from "sonner";

type ConfirmAction = "refund" | "cancel";

export default function OrderDetailPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { data: order, isLoading, isError } = useAdminOrder(id ?? "");
    const updateStatusMutation = useUpdateOrderStatus();
    const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

    if (isLoading) {
        return (
            <div className="p-6 space-y-4">
                <Skeleton className="h-9 w-64" />
                <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
                    <div className="space-y-4">
                        <Skeleton className="h-56 rounded-xl" />
                        <Skeleton className="h-44 rounded-xl" />
                    </div>
                    <div className="space-y-4">
                        <Skeleton className="h-40 rounded-xl" />
                        <Skeleton className="h-36 rounded-xl" />
                    </div>
                </div>
            </div>
        );
    }

    if (isError || !order) {
        return (
            <div className="p-6 text-center">
                <p className="text-muted-foreground">Không tìm thấy đơn hàng.</p>
                <Button variant="ghost" className="mt-4" onClick={() => navigate("/orders")}>
                    <ArrowLeft className="mr-2 h-4 w-4" /> Quay lại danh sách
                </Button>
            </div>
        );
    }

    const items = order.items ?? [];
    const showCancel = canCancelOrder(order.status);
    const showRefund = canRefundOrder(order.status);

    const runStatusUpdate = () => {
        if (!confirmAction) return;

        const newStatus =
            confirmAction === "refund" ? OrderStatus.REFUNDED : OrderStatus.CANCELLED;
        const label = confirmAction === "refund" ? "hoàn tiền" : "hủy";

        updateStatusMutation.mutate(
            { id: order.id, status: newStatus },
            {
                onSuccess: () => {
                    toast.success(`Đã ${label} đơn hàng thành công`);
                    setConfirmAction(null);
                },
                onError: () => {
                    toast.error(`Không thể ${label} đơn hàng`);
                    setConfirmAction(null);
                },
            },
        );
    };

    return (
        <div className="p-6 space-y-4">
            {/* Top bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                    <Button variant="ghost" size="sm" onClick={() => navigate("/orders")}>
                        <ArrowLeft className="mr-2 h-4 w-4" /> Quay lại
                    </Button>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-xl font-bold break-all">{order.orderCode}</h1>
                            <Badge
                                className={`rounded-full ${getOrderStatusClassName(order.status)}`}
                            >
                                {getOrderStatusLabel(order.status)}
                            </Badge>
                        </div>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            {items.length} khóa học · Đặt ngày {formatOrderDate(order.createdAt)}
                        </p>
                    </div>
                </div>

                {(showRefund || showCancel) && (
                    <div className="flex flex-wrap gap-2">
                        {showRefund && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setConfirmAction("refund")}
                                disabled={updateStatusMutation.isPending}
                            >
                                <CircleDollarSign className="mr-2 h-4 w-4" /> Hoàn tiền
                            </Button>
                        )}
                        {showCancel && (
                            <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => setConfirmAction("cancel")}
                                disabled={updateStatusMutation.isPending}
                            >
                                <Ban className="mr-2 h-4 w-4" /> Hủy đơn
                            </Button>
                        )}
                    </div>
                )}
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
                <div className="min-w-0 space-y-4">
                    {/* Courses */}
                    <Panel
                        title="Khóa học trong đơn"
                        description={`${items.length} khóa học được ghi danh từ đơn này`}
                    >
                        {items.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                Đơn hàng chưa có khóa học nào.
                            </p>
                        ) : (
                            <div className="space-y-3">
                                {items.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex items-start gap-4 rounded-lg border bg-muted/20 p-3"
                                    >
                                        {item.courseThumbnail ? (
                                            <img
                                                src={item.courseThumbnail}
                                                alt={item.courseTitle}
                                                className="h-20 w-28 shrink-0 rounded-md object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
                                                Không có ảnh
                                            </div>
                                        )}

                                        <div className="min-w-0 flex-1">
                                            <p className="line-clamp-2 text-sm font-semibold leading-5 break-words">
                                                {item.courseTitle || "Khóa học không còn tồn tại"}
                                            </p>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                Đơn giá: {formatOrderAmount(item.unitPrice)}
                                            </p>
                                            {Number(item.discountAmount) > 0 && (
                                                <p className="mt-0.5 text-xs text-emerald-600 dark:text-emerald-400">
                                                    Đã giảm: {formatOrderAmount(item.discountAmount)}
                                                </p>
                                            )}
                                        </div>

                                        <div className="shrink-0 text-right">
                                            <div className="text-xs text-muted-foreground">
                                                Thành tiền
                                            </div>
                                            <div className="mt-0.5 text-sm font-semibold tabular-nums whitespace-nowrap text-primary">
                                                {formatOrderAmount(item.finalPrice)}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Panel>

                    {/* Order */}
                    <Panel title="Thông tin đơn hàng" description="Mã đơn và mốc thời gian xử lý">
                        <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                            <Field label="Mã đơn" value={order.orderCode} />
                            <Field
                                label="Trạng thái"
                                value={
                                    <Badge
                                        className={`rounded-full ${getOrderStatusClassName(order.status)}`}
                                    >
                                        {getOrderStatusLabel(order.status)}
                                    </Badge>
                                }
                            />
                            <Field label="Ngày tạo" value={formatOrderDate(order.createdAt, true)} />
                            <Field
                                label="Ngày thanh toán"
                                value={formatOrderDate(order.paidAt, true)}
                            />
                            <Field
                                label="Cập nhật lần cuối"
                                value={formatOrderDate(order.updatedAt, true)}
                            />
                            <Field
                                label="Mã giảm giá"
                                value={
                                    order.couponId ? (
                                        <Link
                                            to={`/coupons/${order.couponId}`}
                                            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                                        >
                                            <Ticket className="h-3.5 w-3.5" />
                                            Coupon #{order.couponId}
                                        </Link>
                                    ) : (
                                        "Không áp dụng"
                                    )
                                }
                            />
                        </div>
                    </Panel>
                </div>

                <div className="min-w-0 space-y-4">
                    {/* Customer */}
                    <Panel title="Học viên" description="Người đặt đơn hàng này">
                        <div className="flex items-center gap-3">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                                {(order.userName || order.userEmail || "?").slice(0, 1).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                                <Link
                                    to={`/users/${order.userId}`}
                                    className="block truncate font-semibold hover:underline"
                                >
                                    {order.userName || "Học viên không xác định"}
                                </Link>
                                <p className="truncate text-sm text-muted-foreground">
                                    {order.userEmail || "—"}
                                </p>
                            </div>
                        </div>
                    </Panel>

                    {/* Payment */}
                    <Panel title="Tóm tắt thanh toán" description="Giá trị ghi nhận trên đơn">
                        <div className="space-y-2.5">
                            <Field label="Tạm tính" value={formatOrderAmount(order.subtotal)} />
                            <Field
                                label="Giảm giá"
                                value={
                                    Number(order.discountAmount) > 0
                                        ? `− ${formatOrderAmount(order.discountAmount)}`
                                        : "—"
                                }
                            />
                            <div className="flex items-baseline justify-between gap-4 border-t pt-3">
                                <span className="text-sm font-semibold">Tổng cộng</span>
                                <span className="text-lg font-bold tabular-nums text-primary">
                                    {formatOrderAmount(order.total)}
                                </span>
                            </div>
                            <p className="pt-1 text-xs text-muted-foreground">
                                Trạng thái đơn: {getOrderStatusLabel(order.status)}
                            </p>
                        </div>
                    </Panel>
                </div>
            </div>

            <ConfirmDialog
                open={confirmAction !== null}
                title={
                    confirmAction === "refund" ? "Hoàn tiền đơn hàng" : "Hủy đơn hàng"
                }
                description={
                    confirmAction === "refund"
                        ? `Đơn ${order.orderCode} sẽ được chuyển sang trạng thái đã hoàn tiền. Thao tác này không thể hoàn tác.`
                        : `Đơn ${order.orderCode} sẽ được chuyển sang trạng thái đã hủy. Thao tác này không thể hoàn tác.`
                }
                confirmLabel={confirmAction === "refund" ? "Hoàn tiền" : "Hủy đơn"}
                onConfirm={runStatusUpdate}
                onCancel={() => setConfirmAction(null)}
            />
        </div>
    );
}

function Panel({
    title,
    description,
    children,
}: {
    title: string;
    description?: string;
    children: React.ReactNode;
}) {
    return (
        <section className="rounded-xl border bg-card">
            <div className="border-b px-6 py-4">
                <h2 className="font-semibold">{title}</h2>
                {description && (
                    <p className="text-sm text-muted-foreground">{description}</p>
                )}
            </div>
            <div className="p-6">{children}</div>
        </section>
    );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
    return (
        <div className="flex items-baseline justify-between gap-4">
            <span className="shrink-0 text-sm text-muted-foreground">{label}</span>
            <span className="min-w-0 text-right text-sm font-medium break-words">
                {value ?? "—"}
            </span>
        </div>
    );
}
