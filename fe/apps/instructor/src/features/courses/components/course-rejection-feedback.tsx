import { useId } from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@fe/lib/utils";

export function CourseRejectionFeedback({
  reason,
  className,
}: {
  reason?: string | null;
  className?: string;
}) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-4 sm:p-5",
        className,
      )}
    >
      <CircleAlert
        aria-hidden
        className="mt-0.5 size-5 shrink-0 text-destructive"
      />
      <div className="min-w-0">
        <h2 id={headingId} className="font-semibold text-destructive">
          Lý do từ chối khóa học
        </h2>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">
          {reason?.trim() || "Chưa có lý do được ghi nhận cho lần duyệt này."}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Chỉnh sửa khóa học theo phản hồi trước khi gửi duyệt lại.
        </p>
      </div>
    </section>
  );
}
