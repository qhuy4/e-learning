import { useCatalogCourses } from "@/features/courses/hooks/use-course-catalog";
import {
    HomeCommunity,
    HomeCourses,
} from "@/features/home/components/HomeDiscovery";
import { HomeExplore, HomeHero } from "@/features/home/components/HomeHero";
import {
    HomeBenefits,
    HomeInstructors,
    HomeIntroduction,
    HomeInvitations,
    HomeRoadmap,
} from "@/features/home/components/HomeSections";
import { useHomeArticles, useHomeHighlights } from "@/features/home/home-data";
import { useI18n } from "@/i18n/use-i18n";
import "./home.css";

const englishCourse = /tiếng\s+anh|\b(english|ielts|toeic)\b/i;

export const HomePage = () => {
    const { lang } = useI18n();
    const english = lang === "en";
    const catalog = useCatalogCourses({ page: 1, limit: 16 });
    const featured = [...(catalog.data?.data ?? [])]
        .sort(
            (a, b) =>
                Number(englishCourse.test(b.title)) -
                    Number(englishCourse.test(a.title)) ||
                b.reviewCount - a.reviewCount ||
                b.avgRating - a.avgRating,
        )
        .slice(0, 4);
    const articles = useHomeArticles();
    const highlights = useHomeHighlights(catalog.data, !catalog.isPending);
    const rankedInstructors = highlights.data?.featuredInstructors;

    return (
        <div className="home-page client-page client-page-wide">
            <HomeHero english={english} />
            <HomeExplore english={english} />
            <HomeCourses
                english={english}
                courses={featured}
                loading={catalog.isPending}
                error={catalog.isError}
                onRetry={() => void catalog.refetch()}
            />
            <HomeRoadmap
                english={english}
                metrics={
                    highlights.data?.metrics ?? {
                        courses: catalog.data?.meta.total,
                    }
                }
            />
            <HomeBenefits english={english} />
            <HomeInstructors
                english={english}
                instructors={
                    rankedInstructors?.length
                        ? rankedInstructors
                        : (highlights.data?.directoryInstructors ?? [])
                }
                ranked={!!rankedInstructors?.length}
            />
            <HomeCommunity
                english={english}
                reviews={highlights.data?.reviews ?? []}
                reviewing={highlights.loading}
                posts={articles.data?.items ?? []}
                loadingPosts={articles.isPending}
                postError={articles.isError}
                onRetry={() => void articles.refetch()}
            />
            <HomeIntroduction english={english} />
            <HomeInvitations english={english} />
        </div>
    );
};
