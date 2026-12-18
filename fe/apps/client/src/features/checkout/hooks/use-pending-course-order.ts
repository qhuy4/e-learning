import { useQuery } from "@tanstack/react-query";
import { checkoutService } from "../services/checkout.service";

export function usePendingCourseOrder(courseId: number | undefined, viewerId: number | string | undefined) {
  return useQuery({
    queryKey: ["pending-course-order", viewerId, courseId],
    queryFn: () => checkoutService.getPendingCourseOrder(courseId!),
    enabled: !!viewerId && !!courseId,
    retry: false,
  });
}
