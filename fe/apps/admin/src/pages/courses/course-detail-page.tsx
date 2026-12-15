import { CoursePreviewButton } from "@/features/courses/components/course-preview-button";
import "@fe/components/blog/studio.css";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  ChartNoAxesColumn,
  FileText,
  GraduationCap,
} from "lucide-react";
import { Badge } from "@fe/components/ui/badge";
import { Button } from "@fe/components/ui/button";
import { Skeleton } from "@fe/components/ui/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@fe/components/ui/tabs";
import { Textarea } from "@fe/components/ui/textarea";
import { CourseModeration } from "@/features/courses/components/course-moderation";
import { CourseStatistics } from "@/features/courses/components/course-statistics";
import { CourseCurriculum } from "@/features/courses/components/course-curriculum";
import {
  useAdminCourse,
  useReviewCourse,
} from "@/features/courses/hooks/use-admin-course";
import {
  courseStatusLabel,
  courseStatusClassName,
  courseLevelLabel,
  CourseStatus,
  type AdminCourse,
  type CourseLevel,
} from "@/features/courses/types/admin-course";

const dateTime = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
});
const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});
const chip =
  "rounded-none px-2.5 data-active:text-[var(--blog-action-text)] after:bg-[var(--blog-action)] group-data-horizontal/tabs:after:bottom-[-2px]";
const dateLabel = (value: Date | null) =>
  value ? dateTime.format(new Date(value)) : "—";

function CourseInformation({ course }: { course: AdminCourse }) {
  return (
    <aside className="min-w-0 space-y-4 rounded-xl border bg-card p-4 sm:p-5">
      <h2 className="flex items-center gap-2 font-semibold">
        <FileText
          className="size-4 text-[var(--blog-action-text)]"
          aria-hidden
        />{" "}
        Thông tin khóa học
      </h2>
      <dl className="divide-y text-sm">
        {[
          { label: "Phiên bản", value: "v" + (course.version ?? 1) },
          {
            label: "Ngày tạo",
            value: dateLabel(course.createdAt),
            estimate: course.createdAtEstimated,
          },
          { label: "Ngày duyệt", value: dateLabel(course.reviewedAt) },
          { label: "Ngày xuất bản", value: dateLabel(course.publishedAt) },
          { label: "Cập nhật gần nhất", value: dateLabel(course.updatedAt) },
        ].map(({ label, value, estimate }) => (
          <div
            key={label}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2.5"
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular-nums">
              {value}
              {estimate && (
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  (ước tính)
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {Boolean(course.categories?.length) && (
        <section className="space-y-2 border-t pt-3">
          <h3 className="text-sm font-medium">Danh mục</h3>
          <div className="flex flex-wrap gap-1.5">
            {course.categories?.map((item) => (
              <Badge variant="outline" key={item.id}>
                {item.name}
              </Badge>
            ))}
          </div>
        </section>
      )}
    </aside>
  );
}

function CourseDetailContent({ course }: { course: AdminCourse }) {
  const navigate = useNavigate();
  const review = useReviewCourse();
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectInput, setShowRejectInput] = useState(false);
  const status = Number(course.status) as CourseStatus;
  const sections = course.sections ?? [];
  const totalLessons = sections.reduce(
    (sum, section) => sum + (section.lessons?.length ?? 0),
    0,
  );

  return (
    <div className="blog-studio mx-auto max-w-[96rem] space-y-5 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/courses")}
          className="-ml-2"
        >
          <ArrowLeft className="size-4" /> Quay lại danh sách
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <CoursePreviewButton courseId={course.id} />
          {status === CourseStatus.APPROVED && (
            <Button
              size="sm"
              disabled={review.isPending}
              onClick={() =>
                review.mutate(
                  { id: course.id, status: CourseStatus.PUBLISHED },
                  { onSuccess: () => navigate("/courses") },
                )
              }
            >
              Xuất bản
            </Button>
          )}
          {status === CourseStatus.PENDING_REVIEW && (
            <>
              <Button
                size="sm"
                disabled={review.isPending}
                onClick={() =>
                  review.mutate(
                    { id: course.id, status: CourseStatus.APPROVED },
                    { onSuccess: () => navigate("/courses?view=approved") },
                  )
                }
              >
                Duyệt
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={review.isPending}
                onClick={() => setShowRejectInput(true)}
              >
                Từ chối
              </Button>
            </>
          )}
          {status === CourseStatus.REJECTED && (
            <Button
              size="sm"
              disabled={review.isPending}
              onClick={() => setShowRejectInput(true)}
            >
              Phản hồi lại
            </Button>
          )}
        </div>
      </div>

      <header className="rounded-xl border bg-card p-4 sm:p-5">
        <div className="grid items-start gap-4 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-5">
          {course.thumbnail ? (
            <img
              src={course.thumbnail}
              alt=""
              className="aspect-video w-full rounded-lg border object-cover"
            />
          ) : (
            <div className="grid aspect-video place-items-center rounded-lg bg-[var(--blog-action-soft)] text-[var(--blog-action-text)]">
              <GraduationCap className="size-8" aria-hidden />
            </div>
          )}
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge className={courseStatusClassName[status]}>
                {courseStatusLabel[status] ?? "Chưa xác định"}
              </Badge>
              <span className="text-muted-foreground">
                Phiên bản {course.version ?? 1}
              </span>
            </div>
            <h1 className="break-words text-xl font-semibold tracking-tight sm:text-2xl">
              {course.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="text-muted-foreground">
                {courseLevelLabel[Number(course.level) as CourseLevel] ??
                  "Chưa phân cấp"}
              </span>
              <span className="font-medium tabular-nums">
                {money.format(Number(course.price))}
              </span>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <BookOpen className="size-4" aria-hidden /> {sections.length}{" "}
                chương · {totalLessons} bài học
              </span>
            </div>
            {course.description && (
              <p className="max-w-4xl whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
                {course.description}
              </p>
            )}
          </div>
        </div>
        <CourseModeration course={course} />
      </header>

      {status === CourseStatus.REJECTED && (
        <section className="rounded-xl border border-destructive/25 bg-destructive/5 p-4">
          <h2 className="font-semibold text-destructive">
            Lý do từ chối khóa học
          </h2>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm">
            {course.rejectReason?.trim() || "Chưa có lý do được ghi nhận."}
          </p>
        </section>
      )}
      {showRejectInput && (
        <form
          className="space-y-3 rounded-xl border bg-card p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!rejectReason.trim()) return;
            review.mutate(
              {
                id: course.id,
                status: CourseStatus.REJECTED,
                rejectReason: rejectReason.trim(),
              },
              {
                onSuccess: () => navigate("/courses?view=rejected"),
              },
            );
          }}
        >
          <label className="grid gap-2 text-sm font-medium">
            Lý do gửi cho giảng viên
            <Textarea
              required
              value={rejectReason}
              rows={3}
              maxLength={1000}
              onChange={(event) => setRejectReason(event.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="destructive"
              size="sm"
              disabled={review.isPending || !rejectReason.trim()}
            >
              Gửi lý do từ chối
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={review.isPending}
              onClick={() => {
                setShowRejectInput(false);
                setRejectReason("");
              }}
            >
              Hủy
            </Button>
          </div>
        </form>
      )}
      {review.isError && (
        <p role="alert" className="text-sm text-destructive">
          Không lưu được kết quả duyệt. Vui lòng thử lại.
        </p>
      )}

      <Tabs defaultValue="detail">
        <div className="border-b">
          <TabsList
            aria-label="Chi tiết khóa học"
            variant="line"
            className="h-11 gap-3 p-0"
          >
            <TabsTrigger value="detail" className={chip}>
              <FileText className="size-4" aria-hidden /> Thông tin và nội dung
            </TabsTrigger>
            <TabsTrigger value="statistics" className={chip}>
              <ChartNoAxesColumn className="size-4" aria-hidden /> Thống kê
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent className="mt-3" value="detail">
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,23rem)]">
            <CourseCurriculum
              courseId={course.id}
              sections={sections}
              totalLessons={totalLessons}
            />
            <CourseInformation course={course} />
          </div>
        </TabsContent>
        <TabsContent className="mt-3" value="statistics">
          <CourseStatistics courseId={course.id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

export function CourseDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    data: course,
    isPending,
    isError,
    refetch,
  } = useAdminCourse(id ?? "");
  if (isPending && id) {
    return (
      <div
        aria-busy="true"
        aria-label="Đang tải khóa học"
        className="space-y-4 p-6"
      >
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    );
  }
  if (isError || !course) {
    return (
      <div
        role="alert"
        className="m-4 space-y-3 rounded-xl border bg-card p-6 sm:m-6"
      >
        <p className="font-semibold">Không tải được khóa học</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate("/courses")}>
            Về danh sách
          </Button>
          {id && <Button onClick={() => void refetch()}>Thử lại</Button>}
        </div>
      </div>
    );
  }
  return <CourseDetailContent key={course.id} course={course} />;
}
