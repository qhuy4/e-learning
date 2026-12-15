import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query"
import type {CourseRatingFilter} from "@/features/courses/types/admin-course";
import {adminCourseService} from "@/features/courses/services/admin-course.service"

export const adminCourseKeys = {
    all: ["courses"] as const,
    lists: () => [...adminCourseKeys.all, "list"] as const,
    list: (page: number, limit: number, search?: string, sortBy?: string, sortOrder?: string, status?: number, rating?: CourseRatingFilter) =>
        [...adminCourseKeys.lists(), {page, limit, search, sortBy, sortOrder, status, rating}] as const,
    details: () => [...adminCourseKeys.all, "detail"] as const,
    detail: (id: string) => [...adminCourseKeys.details(), id] as const,
}

export function useAdminCourses(
    page: number,
    limit: number,
    search?: string,
    sortBy?: string,
    sortOrder?: "asc" | "desc",
    status?: number,
    rating?: CourseRatingFilter,
) {
    return useQuery({
        queryKey: adminCourseKeys.list(page, limit, search, sortBy, sortOrder, status, rating),
        queryFn: () => adminCourseService.getCourses(page, limit, search, sortBy, sortOrder, status, rating),
    })
}

export function useAdminCourse(id: string) {
    return useQuery({
        queryKey: adminCourseKeys.detail(id),
        queryFn: () => adminCourseService.getCourse(id),
        enabled: !!id,
    })
}

export function useReviewCourse() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({id, status, rejectReason}: {id: string; status: number; rejectReason?: string}) =>
            adminCourseService.reviewCourse(id, status, rejectReason),
        onSuccess: (_data, variables) => {
            void queryClient.invalidateQueries({queryKey: adminCourseKeys.lists()})
            void queryClient.invalidateQueries({queryKey: adminCourseKeys.detail(variables.id)})
        },
    })
}

export function useToggleLessonPreview(courseId: string) {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({lessonId, isPreview}: {lessonId: string; isPreview: boolean}) =>
            adminCourseService.toggleLessonPreview(lessonId, isPreview),
        onSuccess: () => {
            void queryClient.invalidateQueries({queryKey: adminCourseKeys.detail(courseId)})
        },
    })
}

export function useToggleLessonStatus(courseId: string) {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({lessonId, status}: {lessonId: string; status: number}) =>
            adminCourseService.toggleLessonStatus(lessonId, status),
        onSuccess: () => {
            void queryClient.invalidateQueries({queryKey: adminCourseKeys.detail(courseId)})
        },
    })
}
