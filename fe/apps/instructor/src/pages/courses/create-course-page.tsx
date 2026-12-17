import { useEffect, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router";
import { ChevronLeft, Eye, Save, SendHorizonal } from "lucide-react";
import { toast } from "sonner";

import type { Course } from "@/features/courses/types/course.types";
import { CourseInfoStep } from "@/features/courses/components/create-course/course-info-step";
import { CourseContentStep } from "@/features/courses/components/create-course/course-content-step";
import { CourseRejectionFeedback } from "@/features/courses/components/course-rejection-feedback";
import {
  useCreateCourse,
  useCreatePreviewToken,
  useGetCourseDetail,
  useUpdateCourse,
} from "@/features/courses/hook/use-courses";
import { COURSE_STATUS_CONFIG } from "@/features/courses/types/course.constants";
import { getErrorMessage } from "@/shared/utils/error";

import { Button } from "@fe/components/ui/button";
import { Badge } from "@fe/components/ui/badge";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@fe/components/ui/tabs";
import { Separator } from "@fe/components/ui/separator";
import { COURSE_PRICE_MESSAGE, isValidCoursePrice } from "@fe/lib/vnd-pricing";
import { canEditCourseContent, courseContentReadOnlyMessage } from "@fe/lib/course-editing";
import CourseContentTab from "./course-content-tab";

const CLIENT_URL = import.meta.env.VITE_CLIENT_URL ?? "http://localhost:5173";

export default function CreateCoursePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { courseId } = useParams<{ courseId: string }>();
  const isEditMode = Boolean(courseId);

  const { mutate: createCourse, isPending: isCreating } = useCreateCourse();
  const { mutate: updateCourse, isPending: isUpdating } = useUpdateCourse();
  const { mutate: createPreviewToken, isPending: isCreatingPreview } =
    useCreatePreviewToken();
  const { data: courseResponse, isLoading: isCourseLoading, refetch } = useGetCourseDetail(
    isEditMode ? courseId : undefined,
  );

  const isBusy = isCreating || isUpdating || isCreatingPreview;

  useEffect(() => {
    if (location.state?.refresh && courseId) {
      refetch();
    }
  }, [location.state?.refresh, courseId, refetch]);

  const [courseData, setCourseData] = useState<Course>({
    title: "",
    description: "",
    price: 0,
    level: 1,
    cefrLevelStart: "A1",
    cefrLevelEnd: "A2",
    skillCodes: [],
    thumbnail: undefined,
    sections: [],
  });

  useEffect(() => {
    if (courseResponse?.data) {
      setCourseData(courseResponse.data);
    }
  }, [courseResponse]);

  const updateCourseData = (newData: Partial<Course>) =>
    setCourseData((prev) => ({ ...prev, ...newData }));

  const currentStatus = courseData.status ?? 1;
  const statusCfg = COURSE_STATUS_CONFIG[currentStatus];
  const selectedCourse = courseResponse?.data;
  const canEdit = !isEditMode || Boolean(selectedCourse &&
    canEditCourseContent(selectedCourse.status, selectedCourse.publishedAt));

  const validatePrice = () => {
    if (isValidCoursePrice(Number(courseData.price ?? 0))) return true;
    toast.error(COURSE_PRICE_MESSAGE);
    return false;
  };

  const createFormData = (data: Course, status?: number): FormData => {
    const formData = new FormData();
    formData.append("title", data.title);
    if (data.description) formData.append("description", data.description);
    if (data.level) formData.append("level", String(data.level));
    if (data.cefrLevelStart)
      formData.append("cefrLevelStart", data.cefrLevelStart);
    if (data.cefrLevelEnd) formData.append("cefrLevelEnd", data.cefrLevelEnd);
    formData.append("skillCodes", JSON.stringify(data.skillCodes ?? []));
    formData.append(
      "benefits",
      JSON.stringify(
        (data.benefits ?? []).map((item) => item.trim()).filter(Boolean),
      ),
    );
    if (data.price !== undefined) formData.append("price", String(data.price));
    if (status) formData.append("status", String(status));
    if (data.thumbnail instanceof File) {
      formData.append("thumbnail", data.thumbnail);
    }
    if (data.categories && data.categories.length > 0) {
      formData.append(
        "categories",
        JSON.stringify(data.categories.map((c) => c.name)),
      );
    }
    return formData;
  };

  const handleCreateDraft = () => {
    if (!validatePrice()) return;
    if (!courseData.title.trim()) {
      toast.error("Vui lòng nhập tên khóa học!");
      return;
    }
    const tid = toast.loading("Đang lưu nháp...");
    const formData = createFormData(courseData);
    createCourse(formData, {
      onSuccess: (res) => {
        toast.success("Đã lưu nháp thành công!", { id: tid });
        navigate(`/courses/${res.data.id}`, { replace: true });
      },
      onError: (err) => toast.error(getErrorMessage(err), { id: tid }),
    });
  };

  const handleSaveChanges = () => {
    if (!validatePrice()) return;
    const tid = toast.loading("Đang lưu thay đổi...");
    const formData = createFormData(courseData);
    updateCourse(
      { id: courseId!, data: formData },
      {
        onSuccess: () => toast.success("Đã lưu thay đổi!", { id: tid }),
        onError: (err) => toast.error(getErrorMessage(err), { id: tid }),
      },
    );
  };

  const handleSubmitForReview = () => {
    if (!validatePrice()) return;
    const sections = courseData.sections ?? [];
    const hasSections = sections.length > 0;
    const hasLessons = sections.some((s) => (s.lessons ?? []).length > 0);

    if (!hasSections) {
      toast.error("Khóa học phải có ít nhất một chương trước khi gửi duyệt.");
      return;
    }
    if (!hasLessons) {
      toast.error("Khóa học phải có ít nhất một bài học trước khi gửi duyệt.");
      return;
    }

    const tid = toast.loading("Đang gửi yêu cầu duyệt...");
    const formData = createFormData(courseData, 2);
    updateCourse(
      { id: courseId!, data: formData },
      {
        onSuccess: () => {
          toast.success("Đã gửi yêu cầu duyệt thành công!", { id: tid });
          setCourseData((prev) => ({ ...prev, status: 2 }));
        },
        onError: (err) => {
          toast.error(getErrorMessage(err), { id: tid });
        },
      },
    );
  };

  const openPreview = (
    id: string,
    tid: string | number,
    tab: Window | null,
  ) => {
    createPreviewToken(id, {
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

  const handlePreview = () => {
    if (canEdit && !validatePrice()) return;
    if (!isEditMode && !courseData.title.trim()) {
      toast.error("Vui lòng nhập tên khóa học!");
      return;
    }

    const tid = toast.loading(
      isEditMode && !canEdit
        ? "Đang mở bản xem trước..."
        : "Đang lưu để xem trước...",
    );
    const tab = window.open("about:blank", "_blank");
    if (tab) {
      tab.document.title = "Đang mở bản xem trước...";
      tab.document.body.textContent = "Đang mở bản xem trước...";
    }

    if (!isEditMode) {
      createCourse(createFormData(courseData), {
        onSuccess: (res) => {
          const id = String(res.data.id);
          navigate(`/courses/${id}/edit`, { replace: true });
          openPreview(id, tid, tab);
        },
        onError: (err) => {
          tab?.close();
          toast.error(getErrorMessage(err), { id: tid });
        },
      });
      return;
    }

    if (canEdit) {
      updateCourse(
        { id: courseId!, data: createFormData(courseData) },
        {
          onSuccess: () => openPreview(courseId!, tid, tab),
          onError: (err) => {
            tab?.close();
            toast.error(getErrorMessage(err), { id: tid });
          },
        },
      );
      return;
    }

    openPreview(courseId!, tid, tab);
  };

  const renderActions = () => {
    if (!isEditMode) {
      return (
        <Button
          variant="outline"
          onClick={handleCreateDraft}
          disabled={isBusy}
          className="px-5"
        >
          <Save className="w-4 h-4 mr-2" />
          {isCreating ? "Đang lưu..." : "Tạo khóa học"}
        </Button>
      );
    }

    if (canEdit) {
      return (
        <>
          <Button
            variant="outline"
            onClick={handleSaveChanges}
            disabled={isBusy}
            className="px-5"
          >
            <Save className="w-4 h-4 mr-2" />
            {isUpdating ? "Đang lưu..." : "Lưu thay đổi"}
          </Button>
          <Button
            onClick={handleSubmitForReview}
            disabled={isBusy}
            className="px-5 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-700 hover:to-teal-600 text-white border-0"
          >
            <SendHorizonal className="w-4 h-4 mr-2" />
            {currentStatus === 4 ? "Gửi duyệt lại" : "Gửi duyệt"}
          </Button>
        </>
      );
    }

    return null;
  };

  if (isEditMode && !selectedCourse) {
    return (
      <div className="container mx-auto max-w-6xl space-y-3 py-8">
        <p role="status">
          {isCourseLoading ? "Đang tải khóa học..." : "Không thể tải khóa học."}
        </p>
        <Button variant="outline" onClick={() => navigate(`/courses/${courseId}`)}>
          Quay lại khóa học
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 max-w-6xl">
      <div className="flex items-center gap-3 mb-6">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate(-1)}
          className="rounded-md hover:bg-muted shrink-0 h-8 w-8"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-semibold tracking-tight">
              {isEditMode ? canEdit ? "Chỉnh sửa khóa học" : "Xem khóa học" : "Tạo khóa học mới"}
            </h1>
            {isEditMode && statusCfg && (
              <Badge
                variant={statusCfg.variant}
                className={`text-xs ${
                  currentStatus === 2
                    ? "text-amber-600 border-amber-300 dark:border-amber-700"
                    : currentStatus === 5
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border border-emerald-200"
                      : ""
                }`}
              >
                {statusCfg.label}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {!isEditMode
              ? "Điền thông tin để tạo khóa học mới. Sau khi tạo bạn có thể thêm bài học."
              : canEdit
                ? "Cập nhật thông tin và nội dung khóa học của bạn."
                : courseContentReadOnlyMessage}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
          <Button
            variant="outline"
            onClick={handlePreview}
            disabled={isBusy}
            className="px-4"
          >
            <Eye className="w-4 h-4 mr-2" />
            Xem trước
          </Button>
          {renderActions()}
        </div>
      </div>

      {isEditMode && currentStatus === 4 && (
        <CourseRejectionFeedback
          reason={courseData.rejectReason}
          className="mb-6"
        />
      )}

      <Separator className="mb-6" />

      <Tabs defaultValue="info" className="w-full space-y-6">
        <TabsList className="bg-muted p-1 h-auto rounded-md flex w-fit border border-border/50">
          <TabsTrigger
            value="info"
            className="rounded-sm px-8 py-2 data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:text-emerald-600 dark:data-[state=active]:text-emerald-400 text-sm font-medium transition-all"
          >
            Thông tin khóa học
          </TabsTrigger>

          <TabsTrigger
            value="chapters"
            disabled={!courseId}
            className="rounded-sm px-8 py-2 data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:text-emerald-600 dark:data-[state=active]:text-emerald-400 text-sm font-medium transition-all disabled:opacity-40"
          >
            Chương trình học
          </TabsTrigger>
        </TabsList>

        <TabsContent
          value="info"
          className="m-0 focus-visible:outline-none focus-visible:ring-0"
        >
          <CourseInfoStep
            data={courseData}
            updateData={canEdit ? updateCourseData : () => {}}
            readOnly={!canEdit}
          />
        </TabsContent>

        <TabsContent
          value="chapters"
          className="m-0 focus-visible:outline-none focus-visible:ring-0"
        >
          {canEdit ? (
            <CourseContentStep data={courseData} canReorder updateData={updateCourseData} />
          ) : (
            <CourseContentTab />
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
