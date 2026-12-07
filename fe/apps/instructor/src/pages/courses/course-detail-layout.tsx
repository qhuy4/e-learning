import { courseService } from "@/features/courses/services/course.service";
import { NavLink, Outlet, useParams, useNavigate } from "react-router";
import { ChevronLeft, CopyPlus, Eye, Mail, TriangleAlert, Undo2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useGetCourseDetail, useCancelReview, useCreatePreviewToken, useUpdateCourse } from "@/features/courses/hook/use-courses";
import { getErrorMessage } from "@/shared/utils/error";
import { Button, buttonVariants } from "@fe/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { cn } from "@fe/lib/utils";
import { CourseRejectionFeedback } from "@/features/courses/components/course-rejection-feedback";
import { CourseStatus, type Course } from "@/features/courses/types/course.types";

const suspensionActionClass = "h-10 w-full justify-center gap-2 px-3";

const COURSE_TABS = [
  { label: "Tổng quan", to: "" },
  { label: "Nội dung", to: "/content" },
  { label: "Học viên", to: "/students" },
  { label: "Phân tích", to: "/analytics" },
];

const CLIENT_URL =
  import.meta.env.VITE_CLIENT_URL ?? "http://localhost:5173";

export default function CourseDetailLayout() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { data: courseResponse, error, isError, refetch } = useGetCourseDetail(courseId);
  const course: Course | undefined = courseResponse?.data;
  const [cloning, setCloning] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const { mutateAsync: cancelReview, isPending: isCanceling } = useCancelReview();
  const { mutateAsync: updateCourse, isPending: isSubmitting } = useUpdateCourse();
  const { mutate: createPreviewToken, isPending: isPreviewing } =
    useCreatePreviewToken();

  const isPendingReview = course?.status === CourseStatus.PENDING_REVIEW;
  const isRejected = course?.status === CourseStatus.REJECTED;
  const canSubmitForReview = course?.status === CourseStatus.DRAFT || isRejected;

  const handlePreview = () => {
    if (!courseId) return;

    const tid = toast.loading("Đang mở bản xem trước...");
    const tab = window.open("about:blank", "_blank");
    if (tab) {
      tab.document.title = "Đang mở bản xem trước...";
      tab.document.body.textContent = "Đang mở bản xem trước...";
    }

    createPreviewToken(courseId, {
      onSuccess: (res) => {
        toast.success("Đang mở bản xem trước...", {
          id: tid,
          duration: 2500,
        });
        const url = `${CLIENT_URL}/courses/preview/${res.token}`;
        if (tab) {
          tab.location.href = url;
        } else {
          window.open(url, "_blank", "noopener,noreferrer");
        }
      },
      onError: (err) => {
        tab?.close();
        toast.error(getErrorMessage(err), { id: tid });
      },
    });
  };

  const handleCancelReview = async () => {
    if (!courseId) return;
    const tid = toast.loading("Đang thu hồi...");
    try {
      await cancelReview(courseId);
      toast.success("Đã thu hồi duyệt! Khóa học về trạng thái Bản nháp.", { id: tid });
    } catch (err) {
      toast.error(getErrorMessage(err), { id: tid });
    } finally {
      setConfirmCancel(false);
    }
  };

  const handleSubmitForReview = async () => {
    if (!courseId) return;

    const { data: freshData } = await refetch();
    const freshCourse: Course | undefined = freshData?.data ?? course;
    const sections = freshCourse?.sections ?? [];
    const hasSections = sections.length > 0;
    const allSectionsHaveLessons = sections.every((section) => (section.lessons?.length ?? 0) > 0);

    if (!hasSections) {
      toast.error("Khóa học phải có ít nhất một chương trước khi gửi duyệt.");
      return;
    }
    if (!allSectionsHaveLessons) {
      toast.error("Mỗi chương phải có ít nhất một bài học trước khi gửi duyệt.");
      return;
    }

    const tid = toast.loading("Đang gửi duyệt...");
    try {
      const fd = new FormData();
      fd.append("status", "2");
      await updateCourse({ id: courseId, data: fd });
      toast.success("Đã gửi duyệt! Chờ admin phê duyệt.", { id: tid });
    } catch (err) {
      toast.error(getErrorMessage(err), { id: tid });
    } finally {
      setConfirmSubmit(false);
    }
  };

  if (isError) {
    return (
      <section className="m-4 space-y-3 rounded-xl border bg-card p-5 sm:m-6">
        <h2 className="text-lg font-semibold">Không mở được khóa học</h2>
        <p className="text-sm text-muted-foreground">{getErrorMessage(error)}</p>
        <Button variant="outline" onClick={() => navigate("/courses")}>
          Về danh sách khóa học
        </Button>
      </section>
    );
  }

  return (
    <div className="px-6 py-4 space-y-4">
      {/* Back navigation */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/courses")}
          className="h-8 px-2 text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4 mr-1" />
          Khóa học của tôi
        </Button>
      </div>

      {/* Course header card */}
        <div className="w-fit me-0 ms-auto flex items-center gap-2">
        <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={handlePreview}
            disabled={!courseId || isPreviewing}
        >
          <Eye className="h-3.5 w-3.5 mr-1" />
          Xem trước
        </Button>
        {isPendingReview && (
            <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => setConfirmCancel(true)}
                disabled={isCanceling}
            >
              <Undo2 className="h-3.5 w-3.5 mr-1" />
              Thu hồi duyệt
            </Button>
        )}
        {canSubmitForReview && (
            <Button
                size="sm"
                className="h-8 text-xs bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-700 hover:to-teal-600 text-white border-0"
                onClick={() => setConfirmSubmit(true)}
                disabled={isSubmitting}
            >
              {isRejected ? "Gửi duyệt lại" : "Gửi duyệt"}
            </Button>
        )}
        </div>
      {isRejected && <CourseRejectionFeedback reason={course?.rejectReason} />}
      {course?.status === CourseStatus.SUSPENDED && (
        <section
          aria-labelledby="course-suspension-title"
          className="rounded-xl border border-amber-300/80 bg-amber-50/70 p-4 dark:border-amber-800/60 dark:bg-amber-950/25 sm:p-5"
        >
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-900/45 dark:text-amber-300">
              <TriangleAlert className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 space-y-1">
              <h2 id="course-suspension-title" className="font-semibold text-foreground">
                Phiên bản này đã bị đình chỉ
              </h2>
              <p className="break-words whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">Lý do</span>
                {" — "}
                {course.suspensionReason?.trim() || "Chưa có lý do được ghi nhận."}
              </p>
            </div>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Bạn có thể đề nghị quản trị viên xem xét gỡ đình chỉ hoặc sao chép phiên bản này để chỉnh sửa và gửi duyệt.
          </p>
          <div className="mt-4 grid w-full max-w-[28rem] grid-cols-1 gap-2.5 sm:grid-cols-2">
            <a
              href={CLIENT_URL + "/contact"}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "outline" }), suspensionActionClass)}
            >
              <Mail className="size-4" aria-hidden />
              Liên hệ quản trị viên
            </a>
            <Button
              type="button"
              className={suspensionActionClass}
              disabled={cloning}
              onClick={async () => {
                setCloning(true);
                try {
                  const result = await courseService.cloneCourse(String(course.id));
                  navigate("/courses/" + result.data.id + "/edit");
                } catch (error) {
                  toast.error(getErrorMessage(error));
                } finally {
                  setCloning(false);
                }
              }}
            >
              <CopyPlus className="size-4" aria-hidden />
              {cloning ? "Đang sao chép…" : "Sao chép thành bản nháp"}
            </Button>
          </div>
        </section>
      )}
      {/* Tabs */}
      <div className="border-b">
        <nav className="flex gap-0 -mb-px">
          {COURSE_TABS.map((tab) => {
            const href = tab.to ? `/courses/${courseId}${tab.to}` : `/courses/${courseId}`;
            return (
              <NavLink
                key={tab.to}
                to={href}
                className={({ isActive }) =>
                  cn(
                    "px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                    isActive
                      ? "text-foreground border-b-2 border-foreground"
                      : "text-muted-foreground hover:text-foreground border-b-2 border-transparent"
                  )
                }
                end={tab.to === ""}
              >
                {tab.label}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Tab content */}
      <div className="py-2">
        <Outlet />
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Thu hồi duyệt"
        description="Khóa học sẽ về trạng thái Bản nháp. Bạn có thể chỉnh sửa và gửi duyệt lại sau."
        confirmLabel="Thu hồi"
        onConfirm={handleCancelReview}
        onCancel={() => setConfirmCancel(false)}
      />
      <ConfirmDialog
        open={confirmSubmit}
        title="Gửi duyệt"
        description="Khóa học sẽ được gửi cho admin phê duyệt. Bạn không thể chỉnh sửa khi đang chờ duyệt."
        confirmLabel="Gửi duyệt"
        onConfirm={handleSubmitForReview}
        onCancel={() => setConfirmSubmit(false)}
      />
    </div>
  );
}
