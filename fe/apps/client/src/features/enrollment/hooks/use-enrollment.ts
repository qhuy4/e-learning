import { useQuery } from "@tanstack/react-query";
import {
    enrollmentService,
    type GetMyEnrollmentsParams,
} from "../services/enrollment.service";

export const useMyEnrollments = (
    params?: GetMyEnrollmentsParams,
    options?: { enabled?: boolean },
) => {
    return useQuery({
        queryKey: ["my-enrollments", params],
        queryFn: () => enrollmentService.getMyEnrollments(params),
        enabled: options?.enabled ?? true,
    });
};

export const useEnrollmentCheck = (
    courseSlug: string | undefined,
    enabled?: boolean,
) => {
    return useQuery({
        queryKey: ["enrollment-check", courseSlug],
        queryFn: () => enrollmentService.checkEnrollment(courseSlug!),
        enabled: (enabled ?? true) && !!courseSlug,
    });
};

export function useActiveEnrollments(userId?: number) {
    return useQuery({
        queryKey: ["my-enrollments", "active", userId],
        enabled: userId !== undefined,
        queryFn: async () => {
            const params = { status: 1, limit: 50 };
            const first = await enrollmentService.getMyEnrollments({
                ...params,
                page: 1,
            });
            const entries = [...first.data];
            for (let page = 2; page <= first.meta.totalPages; page++) {
                const next = await enrollmentService.getMyEnrollments({
                    ...params,
                    page,
                });
                entries.push(...next.data);
            }
            return Object.fromEntries(
                entries.map((entry) => [entry.courseId, entry]),
            );
        },
    });
}
