import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
    blogApi,
    safeWebUrl,
    type PostSummary,
} from "@fe/components/blog/model";
import { api } from "@/shared/lib/axios";
import type { CatalogResponse } from "@/features/courses/services/course-catalog.service";
import { instructorService } from "@/features/instructors/services/instructor.service";
import { reviewService } from "@/features/reviews/services/review.service";

export type HomeReview = {
    id: string;
    rating: number;
    comment: string;
    reviewerName: string | null;
    courseTitle: string;
    courseSlug: string;
    createdAt: string | null;
};

export type HomeInstructor = {
    id: string | number;
    name: string;
    headline: string | null;
    bio?: string | null;
    avatarUrl?: string | null;
    certificateTags?: string[];
    avgRating?: number | null;
    reviewCount?: number;
};

export function homeInstructorAvatar(value?: string | null) {
    return (
        safeWebUrl(value) ??
        (value?.startsWith("/storage/img/")
            ? safeWebUrl(api.getUri({ url: value }))
            : undefined)
    );
}

type HomeHighlights = {
    metrics: { courses?: number; students?: number; instructors?: number };
    reviews: HomeReview[];
    featuredInstructors?: HomeInstructor[];
    directoryInstructors?: HomeInstructor[];
};

const blog = blogApi(api);

export function useHomeArticles() {
    return useQuery({
        queryKey: ["blog", "public", "home-latest"],
        queryFn: () => blog.list<PostSummary>(false, { limit: 3 }),
        staleTime: 60_000,
    });
}

async function loadHomeHighlights(
    signal: AbortSignal,
): Promise<HomeHighlights | null> {
    try {
        const response = await api.get<{ data: HomeHighlights }>(
            "/courses/home-highlights",
            { signal },
        );
        return response.data.data;
    } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) return null;
        throw error;
    }
}

// The existing public endpoints keep the landing page populated during a backend rollout.
async function loadExistingHighlights(
    catalog?: CatalogResponse,
): Promise<HomeHighlights> {
    const courses = [...(catalog?.data ?? [])]
        .filter((course) => course.reviewCount > 0)
        .sort((a, b) => b.reviewCount - a.reviewCount)
        .slice(0, 6);
    const [instructors, ...reviews] = await Promise.allSettled([
        instructorService.getInstructors({ limit: 3 }),
        ...courses.map(async (course): Promise<HomeReview[]> => {
            const page = await reviewService.getCourseReviews(course.id, {
                limit: 4,
                sortOrder: "desc",
            });
            return page.data.flatMap((review) => {
                const comment = review.comment?.trim();
                return Number(review.rating) >= 4 && comment
                    ? [
                          {
                              id: review.id,
                              rating: Number(review.rating),
                              comment,
                              reviewerName: review.user?.name ?? null,
                              courseTitle: course.title,
                              courseSlug: course.slug,
                              createdAt: review.createdAt,
                          },
                      ]
                    : [];
            });
        }),
    ] as const);

    return {
        metrics: {
            courses: catalog?.meta.total,
            instructors:
                instructors.status === "fulfilled"
                    ? instructors.value.meta.total
                    : undefined,
        },
        reviews: reviews
            .flatMap((result) =>
                result.status === "fulfilled" ? result.value : [],
            )
            .sort((a, b) =>
                (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
            )
            .slice(0, 6),
        directoryInstructors:
            instructors.status === "fulfilled"
                ? instructors.value.data.map(
                      ({
                          id,
                          name,
                          headline,
                          bio,
                          avatarUrl,
                          certificateTags,
                          avgRating,
                      }) => ({
                          id,
                          name,
                          headline,
                          bio,
                          avatarUrl,
                          certificateTags,
                          avgRating,
                      }),
                  )
                : [],
    };
}

export function useHomeHighlights(
    catalog?: CatalogResponse,
    catalogSettled = false,
) {
    const overview = useQuery({
        queryKey: ["home", "highlights"],
        queryFn: ({ signal }) => loadHomeHighlights(signal),
        staleTime: 60_000,
    });
    const useExisting = overview.data === null || overview.isError;
    const useDirectory =
        !!overview.data && !overview.data.featuredInstructors?.length;
    const fallbackCatalog = useExisting ? catalog : undefined;
    const fallback = useQuery({
        queryKey: [
            "home",
            "highlights",
            "existing",
            fallbackCatalog?.meta.total,
            fallbackCatalog?.data.map(({ id }) => id),
        ],
        queryFn: () => loadExistingHighlights(fallbackCatalog),
        enabled: (useExisting && catalogSettled) || useDirectory,
        staleTime: 60_000,
    });
    return {
        data:
            useDirectory && overview.data
                ? {
                      ...overview.data,
                      directoryInstructors: fallback.data?.directoryInstructors,
                  }
                : (overview.data ?? fallback.data),
        loading:
            overview.isPending ||
            (useExisting && (!catalogSettled || fallback.isPending)),
    };
}
