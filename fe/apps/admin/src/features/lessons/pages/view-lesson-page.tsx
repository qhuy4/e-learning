import { ChevronLeft } from "lucide-react";
import { Link, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@fe/components/ui/badge";
import { buttonVariants } from "@fe/components/ui/button";
import type { ReadOnlyLessonMaterial } from "@fe/components/course-editor/lesson-read-only";
import { LessonDetails } from "../components/lesson-details";
import { useGetLesson } from "../hook/use-lessons";
import { adminRootApi } from "@/shared/lib/axios";

export function ViewLessonPage() {
  const { id } = useParams();
  const { data: lesson, isLoading, isError } = useGetLesson(id ? Number(id) : 0);
  const materials = useQuery({
    queryKey: ["lesson-materials", id],
    enabled: Boolean(lesson),
    queryFn: async () => {
      const response = await adminRootApi.get<{ data: ReadOnlyLessonMaterial[] }>(
        "/instructor/lessons/" + id + "/materials",
      );
      return response.data.data;
    },
  });

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <div className="space-y-3">
        <Link
          className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2" })}
          to={lesson?.courseId ? "/courses/" + lesson.courseId : "/courses"}
        >
          <ChevronLeft className="size-4" /> Quay lại khóa học
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 break-words text-2xl font-semibold tracking-tight sm:text-3xl">
            {lesson?.title ?? "Xem bài học"}
          </h1>
          <Badge variant="outline">Chỉ xem</Badge>
        </div>
      </div>
      {!id ? (
        <p role="status">Quản trị viên chỉ được xem nội dung bài học.</p>
      ) : isLoading ? (
        <p role="status">Đang tải bài học…</p>
      ) : isError || !lesson ? (
        <p role="alert" className="text-sm text-destructive">Không thể tải thông tin bài học.</p>
      ) : (
        <LessonDetails
          lesson={lesson}
          materials={materials.data}
          loadingMaterials={materials.isLoading}
          materialError={materials.isError}
        />
      )}
    </div>
  );
}
