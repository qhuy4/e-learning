import { Avatar, AvatarFallback, AvatarImage } from "@fe/components/ui/avatar";
import { Card } from "@fe/components/ui/card";
import { formatVND } from "@fe/lib/utils";
import { CalendarDays, Star, Video } from "lucide-react";
import type { InstructorListItem } from "../../types/instructor.type";

interface InstructorSummaryCardProps {
    instructor: InstructorListItem;
    summaryDate: string;
    selectedTimeLabel: string;
    durationMinutes: number;
}

export function InstructorSummaryCard({
    instructor,
    summaryDate,
    selectedTimeLabel,
    durationMinutes,
}: InstructorSummaryCardProps) {
    const total = Math.round((instructor.hourlyRate * durationMinutes) / 60);
    return (
        <Card className="gap-0 rounded-2xl border bg-card p-5 sm:p-6">
            <div className="flex items-start gap-3">
                <Avatar className="size-14" aria-hidden>
                    {instructor.avatarUrl && <AvatarImage src={instructor.avatarUrl} alt="" />}
                    <AvatarFallback className="bg-primary/15 text-lg font-bold text-foreground">
                        {instructor.name.trim()[0]?.toUpperCase()}
                    </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                    <h2 className="wrap-anywhere text-lg font-bold leading-tight">{instructor.name}</h2>
                    {instructor.headline && <p className="mt-1 wrap-anywhere text-sm text-muted-foreground">{instructor.headline}</p>}
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {instructor.avgRating > 0 && (
                            <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                                <Star className="size-3.5 fill-amber-400 text-amber-500" aria-hidden />
                                {instructor.avgRating.toFixed(1)}
                            </span>
                        )}
                        <span>{instructor.totalStudents} học viên</span>
                    </div>
                </div>
            </div>
            {instructor.bio && (
                <div className="mt-4 border-t border-border pt-4">
                    <h3 className="text-sm font-semibold">Giới thiệu</h3>
                    <p className="mt-1.5 whitespace-pre-line wrap-anywhere text-sm leading-relaxed text-muted-foreground">{instructor.bio}</p>
                </div>
            )}
            <div className="mt-5 rounded-xl bg-muted/45 p-4 text-sm">
                <h3 className="flex items-center gap-2 font-semibold">
                    <CalendarDays className="size-4 shrink-0" aria-hidden /> Thông tin buổi học
                </h3>
                <dl className="mt-3 space-y-2.5">
                    <div className="flex justify-between gap-3">
                        <dt className="shrink-0 text-muted-foreground">Ngày giờ</dt>
                        <dd className="text-right font-medium">
                            {summaryDate}
                            <span className="block text-xs text-muted-foreground">{selectedTimeLabel || "Chưa chọn giờ"}</span>
                        </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">Thời lượng</dt>
                        <dd>{durationMinutes} phút</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">Đơn giá</dt>
                        <dd className="tabular-nums">{formatVND(instructor.hourlyRate)}{instructor.hourlyRate > 0 && " / giờ"}</dd>
                    </div>
                    <div className="flex justify-between gap-3 border-t border-border pt-2.5">
                        <dt className="font-semibold">Học phí buổi học</dt>
                        <dd className="font-bold tabular-nums">{formatVND(total)}</dd>
                    </div>
                </dl>
            </div>
            <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                <Video className="size-4 shrink-0" aria-hidden /> Học trực tuyến 1:1
            </p>
        </Card>
    );
}
