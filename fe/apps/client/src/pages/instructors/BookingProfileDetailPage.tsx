import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarClock, Loader2 } from "lucide-react";
import { api } from "@/shared/lib/axios";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { studentLoginPath } from "@/features/auth/utils/student-login-path";
import {
    BookingBreadcrumbs,
    BookingHero,
    BookingLoading,
    BookingNotFound,
    BookingSubmitSection,
    DateSlotPicker,
    InstructorSummaryCard,
    QuickNotesCard,
} from "@/features/instructors/components/booking";
import {
    formatSummaryDate,
    getUpcomingDays,
} from "@/features/instructors/utils/days";
import {
    useAvailabilityWindow,
    useDayWindows,
    useInstructorDetail,
} from "@/features/instructors/hooks/use-instructors";
import {
    addMinutesToTime,
    type DurationMinutes,
    DURATIONS,
    formatSlotLabel,
    generateStartTimes,
} from "@/features/instructors/config/slots";
import { VoucherSelect } from "@/features/checkout/components/VoucherSelect";
import { getApiErrorMessage, type CouponValidationResult } from "@/features/checkout/services/checkout.service";
import { isAxiosError } from "axios";
import { Button } from "@fe/components/ui/button";
import { isValidBookingHourlyRate, isValidVnpayCheckoutAmount, VNPAY_AMOUNT_MESSAGE } from "@fe/lib/vnd-pricing";

type BookingRequest = {
    key: string;
    body: {
        bookingDate: string;
        startTime: string;
        endTime: string;
        notes: string;
        couponId?: number;
    };
};

type CheckoutStatus = {
    bookingId: number;
    status: 0 | 1 | 2;
    checkoutOpen: boolean;
};

function readBookingRequest(storageKey: string): BookingRequest | null {
    try {
        const saved = sessionStorage.getItem(storageKey);
        return saved ? JSON.parse(saved) as BookingRequest : null;
    } catch {
        return null;
    }
}

export const BookingProfileDetailPage = () => {
    const { instructorId } = useParams<{ instructorId: string }>();
    const location = useLocation();
    const { user, isAuthenticated } = useAuth();
    const requestStorageKey = `piemind:bookingRequest:${user?.id}:${instructorId}`;
    const [savedRequest, setSavedRequest] = useState(() => ({
        storageKey: requestStorageKey,
        request: readBookingRequest(requestStorageKey),
    }));

    const pendingRequest = savedRequest.storageKey === requestStorageKey
        ? savedRequest.request
        : readBookingRequest(requestStorageKey);

    const saveBookingRequest = useCallback((request: BookingRequest | null) => {
        setSavedRequest({ storageKey: requestStorageKey, request });
        try {
            if (request) sessionStorage.setItem(requestStorageKey, JSON.stringify(request));
            else sessionStorage.removeItem(requestStorageKey);
        } catch {
            // The current page can still retry if browser storage is unavailable.
        }
    }, [requestStorageKey]);

    const daysList = useMemo(() => getUpcomingDays(), []);
    const initialValidDay = daysList[0];

    const [selectedDate, setSelectedDate] = useState(initialValidDay.dateStr);
    const [selectedTime, setSelectedTime] = useState("");
    const [duration, setDuration] = useState<DurationMinutes>(DURATIONS[2]);
    const [notes, setNotes] = useState("");
    const [appliedCoupon, setAppliedCoupon] = useState<CouponValidationResult | null>(null);
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const id = window.setInterval(() => setNow(new Date()), 30_000);
        return () => window.clearInterval(id);
    }, []);

    const id = Number(instructorId);

    const { data: instructor, isLoading, isError } = useInstructorDetail(id);

    const dayDates = useMemo(() => daysList.map((d) => d.dateStr), [daysList]);
    const { data: dayWindows, isLoading: daysLoading } = useDayWindows(
        dayDates,
        instructor?.id,
    );

    const { data: availability, isLoading: slotsLoading } =
        useAvailabilityWindow(selectedDate, instructor?.id);

    const startTimes = useMemo(
        () =>
            generateStartTimes({
                windowStart: availability?.start ?? null,
                windowEnd: availability?.end ?? null,
                durationMinutes: duration,
                busy: availability?.busy ?? [],
                dateStr: selectedDate,
                now,
            }),
        [availability, duration, selectedDate, now],
    );

    const activeTime = useMemo(() => {
        if (selectedTime && startTimes.includes(selectedTime)) {
            return selectedTime;
        }
        return startTimes[0] ?? "";
    }, [selectedTime, startTimes]);

    const selectedTimeLabel = activeTime ? formatSlotLabel(activeTime) : "";
    const activeDay = daysList.find((d) => d.dateStr === selectedDate);
    const summaryDate = formatSummaryDate(activeDay, selectedDate);

    const booking = useMutation({
        mutationFn: async ({ key, body }: BookingRequest) => {
            const response = await api.post(`/bookings/checkout/${id}`, body, {
                headers: { "Idempotency-Key": key },
            });
            return response.data?.data ?? response.data;
        },
        onError: (error) => {
            const status = isAxiosError(error) ? error.response?.status : undefined;
            if (status && [400, 403, 404, 409, 422].includes(status)) saveBookingRequest(null);
        },
        onSuccess: (checkout) => {
            try {
                sessionStorage.setItem(
                    "piemind:lastBookingCheckout",
                    JSON.stringify({ bookingId: checkout.bookingId, instructorName: instructor?.name }),
                );
            } catch {
                // Display metadata is optional.
            }
            if (checkout.status !== 1) saveBookingRequest(null);
            window.location.assign(checkout.paymentUrl);
        },
    });

    const { data: checkoutStatus, isPending: checkingRequest, refetch: refetchCheckoutStatus } = useQuery({
        queryKey: ["booking-checkout-status", user?.id, id, pendingRequest?.key],
        enabled: isAuthenticated && id > 0 && !!pendingRequest && !booking.isPending,
        queryFn: async () => {
            const { data } = await api.get<{ data: CheckoutStatus | null }>(
                `/bookings/checkout/${id}/status`,
                { headers: { "Idempotency-Key": pendingRequest!.key } },
            );
            return data.data;
        },
        retry: false,
        refetchInterval: (query) => query.state.data?.status === 1 ? 5_000 : false,
    });

    const requestFinished = checkoutStatus?.status === 2 || checkoutStatus?.status === 0;
    useEffect(() => {
        if (requestFinished && !booking.isPending) saveBookingRequest(null);
    }, [requestFinished, booking.isPending, saveBookingRequest]);

    useEffect(() => {
        if (!pendingRequest) return;
        function refreshOnReturn(event: PageTransitionEvent) {
            if (event.persisted) void refetchCheckoutStatus();
        }
        window.addEventListener("pageshow", refreshOnReturn);
        return () => window.removeEventListener("pageshow", refreshOnReturn);
    }, [pendingRequest, refetchCheckoutStatus]);

    useEffect(() => {
        if (instructor && location.hash === "#ho-so") {
            document.getElementById("ho-so")?.scrollIntoView({ block: "start" });
        }
    }, [instructor, location.hash]);

    if (!isAuthenticated) return <Navigate to={studentLoginPath(location)} replace />;
    if (isLoading) return <BookingLoading />;
    if (isError || !instructor) return <BookingNotFound />;

    const subtotal = Math.round((instructor.hourlyRate * duration) / 60);
    const amount = Math.max(0, subtotal - (appliedCoupon?.discountAmount ?? 0));
    const priceError = !isValidBookingHourlyRate(instructor.hourlyRate)
        ? "Học phí 1:1 của giảng viên hiện chưa hợp lệ. Bạn có thể đặt lịch khi học phí được cập nhật."
        : !isValidVnpayCheckoutAmount(amount) ? VNPAY_AMOUNT_MESSAGE : null;
    const submitError = booking.isError
        ? getApiErrorMessage(booking.error, "Không thể đặt lịch. Vui lòng thử lại.")
        : null;
    const showRequest = !!pendingRequest && !requestFinished;
    const paymentPending = checkoutStatus?.status === 1;

    return (
        <main className="min-h-screen w-full bg-muted/30 pb-20 pt-8 text-foreground">
            <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6">
                <BookingBreadcrumbs instructorName={instructor.name} />
                <BookingHero instructorName={instructor.name} />

                <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
                    <div className="flex flex-col gap-6 lg:col-span-8">
                        {showRequest && (
                            <section aria-labelledby="unfinished-booking" className="rounded-xl border border-border bg-card p-4 sm:p-5">
                                <div className="flex items-start gap-3">
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                        {checkingRequest || booking.isPending
                                            ? <Loader2 className="size-5 animate-spin" aria-hidden />
                                            : <CalendarClock className="size-5" aria-hidden />}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <h2 id="unfinished-booking" className="font-semibold text-foreground">
                                            {checkingRequest ? "Đang kiểm tra yêu cầu đặt lịch"
                                                : paymentPending ? "Lịch hẹn đang chờ thanh toán"
                                                    : "Yêu cầu đặt lịch chưa hoàn tất"}
                                        </h2>
                                        <p className="mt-1 text-sm tabular-nums text-muted-foreground">
                                            {pendingRequest.body.bookingDate.split("-").reverse().join("/")} · {pendingRequest.body.startTime.slice(0, 5)}–{pendingRequest.body.endTime.slice(0, 5)}
                                        </p>
                                        {!checkingRequest && (
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                {paymentPending && !checkoutStatus.checkoutOpen ? (
                                                    <Link className="inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-sm font-semibold hover:bg-muted" to={`/payment/result?type=booking&bookingId=${checkoutStatus.bookingId}`}>
                                                        Xem trạng thái <ArrowRight className="size-4" aria-hidden />
                                                    </Link>
                                                ) : (
                                                    <Button size="sm" disabled={booking.isPending} onClick={() => booking.mutate(pendingRequest)}>
                                                        {paymentPending ? "Tiếp tục thanh toán" : "Thử lại yêu cầu"}
                                                    </Button>
                                                )}
                                                <Button variant="ghost" size="sm" disabled={booking.isPending} onClick={() => saveBookingRequest(null)}>
                                                    Chọn lịch khác
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </section>
                        )}
                        <DateSlotPicker
                            daysList={daysList}
                            activeDay={activeDay}
                            selectedDate={selectedDate}
                            onSelectDate={(date) => {
                                setSelectedDate(date);
                                setSelectedTime("");
                            }}
                            slotsLoading={slotsLoading}
                            window={availability}
                            dayWindows={dayWindows}
                            daysLoading={daysLoading}
                            duration={duration}
                            onDurationChange={(d) => {
                                setDuration(d);
                                setSelectedTime("");
                                setAppliedCoupon(null);
                            }}
                            startTimes={startTimes}
                            activeTime={activeTime}
                            onSelectTime={setSelectedTime}
                        />

                        <QuickNotesCard
                            instructorName={instructor.name}
                            notes={notes}
                            onNotesChange={setNotes}
                        />

                        {subtotal > 0 && (
                            <div className="rounded-xl border bg-card p-5">
                                <VoucherSelect
                                    bookingMinutes={duration}
                                    amount={subtotal}
                                    selected={appliedCoupon}
                                    onSelect={setAppliedCoupon}
                                />
                            </div>
                        )}

                        <BookingSubmitSection
                            errorMessage={priceError ?? submitError}
                            isPending={booking.isPending}
                            disabled={!activeTime || booking.isPending || showRequest || !!priceError}
                            amount={amount}
                            userEmail={user?.email}
                            onConfirm={() => {
                                const request = {
                                    key: crypto.randomUUID(),
                                    body: {
                                        bookingDate: selectedDate,
                                        startTime: `${activeTime}:00`,
                                        endTime: `${addMinutesToTime(activeTime, duration)}:00`,
                                        notes: [notes, "Múi giờ: ICT (GMT+7)"].filter(Boolean).join(" — "),
                                        couponId: subtotal > 0 ? appliedCoupon?.id : undefined,
                                    },
                                };
                                saveBookingRequest(request);
                                booking.mutate(request);
                            }}
                        />
                    </div>

                    <aside id="ho-so" className="scroll-mt-24 lg:sticky lg:top-24 lg:col-span-4">
                        <InstructorSummaryCard
                            instructor={instructor}
                            summaryDate={summaryDate}
                            selectedTimeLabel={selectedTimeLabel}
                            durationMinutes={duration}
                        />
                    </aside>
                </div>
            </div>
        </main>
    );
};
