import { Button } from "@fe/components/ui/button";
import { CalendarCheck, CreditCard, Loader2, ShieldCheck } from "lucide-react";

interface BookingSubmitSectionProps {
    errorMessage: string | null;
    isPending: boolean;
    disabled: boolean;
    amount: number;
    userEmail?: string;
    onConfirm: () => void;
}

export function BookingSubmitSection({
    errorMessage,
    isPending,
    disabled,
    amount,
    userEmail,
    onConfirm,
}: BookingSubmitSectionProps) {
    const isFree = amount === 0;

    return (
        <div className="flex flex-col gap-3 pt-2">
            {errorMessage && (
                <p role="alert" className="text-sm text-destructive font-medium bg-destructive/10 p-3 rounded-lg border border-destructive/20">
                    {errorMessage}
                </p>
            )}

            <Button
                disabled={disabled}
                onClick={onConfirm}
                className="w-full py-6 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-lg font-extrabold transition-all flex items-center justify-center gap-3 cursor-pointer disabled:cursor-not-allowed"
            >
                {isPending ? (
                    <Loader2 className="size-5 animate-spin" />
                ) : isFree ? (
                    <CalendarCheck className="size-5" />
                ) : (
                    <CreditCard className="size-5" />
                )}
                <span>
                    {isPending
                        ? "Đang kiểm tra lịch..."
                        : isFree
                            ? "Đặt lịch miễn phí"
                            : `Thanh toán ${new Intl.NumberFormat("vi-VN").format(amount)} ₫`}
                </span>
            </Button>

            <div className="flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
                <ShieldCheck className="size-4 text-secondary shrink-0" />
                <span>
                    {isFree
                        ? "Lịch sẽ được xác nhận khi khung giờ còn trống. Thông tin gửi tới "
                        : "Lịch sẽ được xác nhận sau khi thanh toán qua VNPay. Thông tin gửi tới "}
                    <strong>{userEmail || "email của bạn"}</strong>.
                </span>
            </div>
        </div>
    );
}
