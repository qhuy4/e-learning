import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import { Label } from "@fe/components/ui/label";
import { Badge } from "@fe/components/ui/badge";
import { ChevronLeft, BookOpen, Layers } from "lucide-react";
import { useNavigate, useSearchParams, useParams } from "react-router";
import { LessonForm } from "@/features/lessons/components/lesson-form";
import { useCreateLesson, useLessonMaterials, useUpdateLesson } from "../hook/use-lessons";
import { useLessonCourse } from "../hook/use-lesson-course";
import { lessonService } from "../services/lesson.service";
import { toast } from "sonner";
import type { LessonType } from "../types/lesson.types";
import { getErrorMessage } from "@/shared/utils/error";
import { courseContentReadOnlyMessage } from "@fe/lib/course-editing";

export function CreateLessonPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { id } = useParams();
  const sectionId = searchParams.get("sectionId");
  const requestedCourseId = searchParams.get("courseId");
  const isEditing = !!id;

  const { lessonQuery, lesson, courseId, courseTitle, sectionTitle, editable, checkingPermission, isCourseLoading } =
    useLessonCourse(Number(id ?? 0), requestedCourseId, sectionId);
  const { mutate: createLesson, isPending: isCreating } = useCreateLesson();
  const { mutate: updateLesson, isPending: isUpdating } = useUpdateLesson();
  const isSaving = isCreating || isUpdating;

  const materials = useLessonMaterials(lesson && !editable && !checkingPermission ? Number(id) : undefined);

  const toCourse = () => courseId
    ? navigate(`/courses/${courseId}/content`, { state: { refresh: Date.now() } })
    : navigate(-1);

  const handleSave = (data: { title: string; type: LessonType; duration?: number; position?: number; content?: string; isPreview: boolean; videoSource?: File | string; thumbnail?: File | string; materials?: File[] }) => {
    if (!editable) return;
    if (isEditing) {
      const tid = toast.loading("Đang cập nhật bài học...");
      updateLesson(
        { id: Number(id), data: { ...data, courseId: Number(courseId) } as any },
        {
          onSuccess: () => {
            toast.success("Đã cập nhật bài học!", { id: tid });
            toCourse();
          },
          onError: (err) => {
            toast.error(getErrorMessage(err), { id: tid });
          },
        }
      );
    } else {
      if (!sectionId) {
        toast.error("Không tìm thấy ID chương.");
        return;
      }
      const tid = toast.loading("Đang tạo bài học...");
      createLesson(
        { sectionId: Number(sectionId), data: { ...data, sectionId: Number(sectionId), courseId: Number(courseId) } as any },
        {
          onSuccess: async (res: any) => {
            const lessonId = res?.data?.id ?? res?.id;
            const materials: File[] = data.materials ?? [];
            if (materials.length > 0 && lessonId) {
              // Bài học đã tạo xong → tải các tài liệu đính kèm lên
              toast.loading(`Đang tải ${materials.length} tài liệu lên...`, { id: tid });
              let failed = 0;
              for (const file of materials) {
                try {
                  await lessonService.uploadMaterial(Number(lessonId), file);
                } catch {
                  failed++;
                }
              }
              if (failed > 0) {
                toast.error(
                  `Đã tạo bài học, nhưng ${failed} tài liệu tải lên thất bại. Bạn có thể bổ sung sau trong trang Chỉnh sửa.`,
                  { id: tid },
                );
              } else {
                toast.success(`Đã tạo bài học và ${materials.length} tài liệu đính kèm!`, { id: tid });
              }
            } else if (materials.length > 0) {
              toast.warning(
                "Đã tạo bài học nhưng không tải được tài liệu. Hãy bổ sung trong trang Chỉnh sửa.",
                { id: tid },
              );
            } else {
              toast.success("Đã tạo bài học thành công!", { id: tid });
            }
            toCourse();
          },
          onError: (err) => {
            toast.error(getErrorMessage(err), { id: tid });
          },
        }
      );
    }
  };

  if (lessonQuery.isLoading || checkingPermission) {
    return (
      <div className="container mx-auto py-8 max-w-6xl">
        <p>Đang tải dữ liệu bài học...</p>
      </div>
    );
  }

  if (isEditing && (lessonQuery.isError || !lesson)) {
    return (
      <div role="alert" className="container mx-auto max-w-6xl space-y-4 py-8">
        <p className="text-sm text-destructive">Không thể tải bài học. Vui lòng kiểm tra quyền truy cập hoặc thử lại.</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => lessonQuery.refetch()}>Thử lại</Button>
          <Button variant="ghost" onClick={() => navigate(-1)}>Quay lại</Button>
        </div>
      </div>
    );
  }

  if (!editable && !isEditing) {
    return (
      <div className="container mx-auto max-w-6xl space-y-3 py-8">
        <p role="alert">{courseContentReadOnlyMessage}</p>
        <Button variant="outline" onClick={toCourse}>Quay lại chương trình học</Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 max-w-6xl">
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="icon" aria-label="Quay lại chương trình học" onClick={toCourse} className="rounded-md hover:bg-muted h-8 w-8">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight">
              {isEditing ? editable ? "Chỉnh sửa bài học" : "Xem bài học" : "Thêm bài học mới"}
            </h1>
            {!editable && <Badge variant="outline">Chỉ xem</Badge>}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {editable ? "Cấu hình video, tài liệu và nội dung cho bài học." : "Xem nội dung của phiên bản hiện tại."}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="space-y-2">
          <Label htmlFor="lesson-course" className="font-medium flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-muted-foreground" />
            Khóa học
          </Label>
          <Input
            id="lesson-course"
            value={courseTitle ?? ""}
            placeholder={isCourseLoading ? "Đang tải..." : "Không tải được tên khóa học"}
            disabled
            className="bg-muted/50"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="lesson-section" className="font-medium flex items-center gap-2">
            <Layers className="h-4 w-4 text-muted-foreground" />
            Chương
          </Label>
          <Input
            id="lesson-section"
            value={sectionTitle ?? ""}
            placeholder={isCourseLoading ? "Đang tải..." : "Không tải được tên chương"}
            disabled
            className="bg-muted/50"
          />
        </div>
      </div>

      <LessonForm
        initialData={lesson}
        onSave={handleSave}
        onCancel={toCourse}
        isSaving={isSaving}
        readOnly={!editable}
        materials={materials.data?.data}
        loadingMaterials={materials.isLoading}
        materialError={materials.isError}
      />
    </div>
  );
}
