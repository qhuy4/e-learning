import { canEditCourseContent } from "@fe/lib/course-editing";
import { useGetCourseDetail } from "@/features/courses/hook/use-courses";
import type { Course } from "@/features/courses/types/course.types";
import { useGetLesson } from "./use-lessons";

export function useLessonCourse(
  lessonId: number,
  requestedCourseId: string | null,
  requestedSectionId?: string | null,
) {
  const lessonQuery = useGetLesson(lessonId);
  const lesson = lessonQuery.data?.data;
  const lessonCourseId = lesson?.courseId?.toString();
  const courseQuery = useGetCourseDetail(lessonCourseId ?? requestedCourseId ?? undefined);
  const course: Course | undefined = courseQuery.data?.data;
  const sectionId = lessonId ? lesson?.sectionId : requestedSectionId;
  const section = course?.sections?.find((item) => String(item.id) === String(sectionId));

  // Older lesson responses omit permissions. Use the instructor's course only
  // if the section returned by the lesson belongs to that course.
  const editable = lesson?.canEditContent ?? Boolean(
    section && course && canEditCourseContent(course.status, course.publishedAt),
  );
  const checkingPermission = lesson?.canEditContent === undefined && courseQuery.isLoading;

  return {
    lessonQuery,
    lesson,
    courseId: lessonCourseId ?? (section || !lessonId ? requestedCourseId : undefined),
    courseTitle: lesson?.courseTitle ?? (section || !lessonId ? course?.title : undefined),
    sectionTitle: lesson?.sectionTitle ?? section?.title,
    editable,
    checkingPermission,
    isCourseLoading: courseQuery.isLoading,
  };
}
