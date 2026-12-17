import { useEffect, useMemo, useState } from "react";
import { Navigate, useLocation, useParams } from "react-router";
import { useMutation } from "@tanstack/react-query";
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
    const [pendingRequest, setPendingRequest] = useState<BookingRequest | null>(null);

    useEffect(() => {
        setPendingRequest(readBookingRequest(requestStorageKey));
    }, [requestStorageKey]);

    function saveBookingRequest(request: BookingRequest | null) {
        setPendingRequest(request);
        try {
            if (request) sessionStorage.setItem(requestStorageKey, JSON.stringify(request));
            else sessionStorage.removeItem(requestStorageKey);
        } catch {
            // The current page can still retry if browser storage is unavailable.
        }
    }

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

    return (
        <main className="min-h-screen w-full bg-muted/30 pb-20 pt-8 text-foreground">
            <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6">
                <BookingBreadcrumbs instructorName={instructor.name} />
                <BookingHero instructorName={instructor.name} />

                <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
                    <div className="flex flex-col gap-6 lg:col-span-8">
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

                        {pendingRequest && (
                            <div className="rounded-xl border bg-card p-4 text-sm">
                                <p className="font-semibold">Bạn có một yêu cầu đặt lịch cần kiểm tra</p>
                                <p className="mt-1 text-muted-foreground">
                                    {pendingRequest.body.bookingDate} · {pendingRequest.body.startTime.slice(0, 5)}–{pendingRequest.body.endTime.slice(0, 5)}
                                </p>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    <Button disabled={booking.isPending} onClick={() => booking.mutate(pendingRequest)}>
                                        Tiếp tục yêu cầu
                                    </Button>
                                    <Button variant="outline" disabled={booking.isPending} onClick={() => saveBookingRequest(null)}>
                                        Chọn lịch khác
                                    </Button>
                                </div>
                            </div>
                        )}
                        <BookingSubmitSection
                            errorMessage={priceError ?? submitError}
                            isPending={booking.isPending}
                            disabled={!activeTime || booking.isPending || !!pendingRequest || !!priceError}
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

                    <aside className="sticky top-6 flex flex-col gap-4 lg:col-span-4">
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
