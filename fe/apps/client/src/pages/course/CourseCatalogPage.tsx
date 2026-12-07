import { useRef, useState, type SyntheticEvent } from "react";
import { Link, useSearchParams } from "react-router";
import {
    ArrowRight,
    Search,
    Star,
    CircleCheck,
    BookOpen,
    Filter,
    X,
} from "lucide-react";
import { Button, buttonVariants } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import { Skeleton } from "@fe/components/ui/skeleton";
import { Card } from "@fe/components/ui/card";
import { Pagination } from "@fe/components/common/Pagination";
import { CourseSelect } from "@/components/CourseSelect";
import {
    useCatalogCourses,
    useCatalogStats,
} from "@/features/courses/hooks/use-course-catalog";
import type { CatalogCourse } from "@/features/courses/components/Catalog/types";
import {
    catalogSkills,
    isCatalogSkill,
    type CatalogSkill,
} from "@/features/courses/components/Catalog/skills";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { useActiveEnrollments } from "@/features/enrollment/hooks/use-enrollment";
import type { Enrollment } from "@/features/enrollment/services/enrollment.service";
import { CourseCatalogHero } from "./CourseCatalogHero";
import "@/pages/course/course-catalog.css";

const levelMap: Record<number, { label: string; cefr: string; group: string }> =
    {
        1: { label: "Cơ bản", cefr: "A1-A2", group: "beginner" },
        2: { label: "Trung cấp", cefr: "B1-B2", group: "intermediate" },
        3: { label: "Nâng cao", cefr: "B2-C1", group: "advanced" },
    };

const priceRanges = [
    { id: "all", label: "Mọi mức giá" },
    { id: "free", label: "Miễn phí", price: "free" as const },
    {
        id: "under-500",
        label: "Dưới 500.000 ₫",
        minPrice: 1,
        maxPrice: 499_999,
    },
    {
        id: "500-1000",
        label: "500.000 – 1.000.000 ₫",
        minPrice: 500_000,
        maxPrice: 1_000_000,
    },
    { id: "over-1000", label: "Trên 1.000.000 ₫", minPrice: 1_000_001 },
];

const formatPrice = (price: number) => {
    if (price === 0) return "Miễn phí";
    return `${price.toLocaleString("vi-VN")} ₫`;
};

/** Ẩn ảnh nếu load lỗi (URL chết/hết hạn) để lộ placeholder phía dưới. */
const hideBrokenImg = (e: SyntheticEvent<HTMLImageElement>) => {
    e.currentTarget.style.display = "none";
};

const getInitials = (name: string | null) => {
    if (!name) return "G";
    return name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
};

export const CourseCatalogPage = () => {
    const { user, isAuthenticated } = useAuth();
    const { data: enrollments } = useActiveEnrollments(
        isAuthenticated ? user?.id : undefined,
    );
    const [params, setParams] = useSearchParams();
    const search = params.get("q") ?? "";
    const requestedSkill = params.get("skill");
    const skill = isCatalogSkill(requestedSkill) ? requestedSkill : undefined;
    const [sort, setSort] = useState("popular");
    const [pageState, setPageState] = useState({ search, skill, page: 1 });
    const page =
        pageState.search === search && pageState.skill === skill
            ? pageState.page
            : 1;
    const setPage = (next: number) =>
        setPageState({ search, skill, page: next });
    const [limit, setLimit] = useState(8);
    const resultsHeading = useRef<HTMLHeadingElement>(null);
    const [selectedLevels, setSelectedLevels] = useState<number[]>([]);
    const [activeLevelTab, setActiveLevelTab] = useState("all");
    const [priceRange, setPriceRange] = useState("all");
    const [minRating, setMinRating] = useState(0);
    const selectedPriceRange =
        priceRanges.find((range) => range.id === priceRange) ?? priceRanges[0];

    const { data: stats } = useCatalogStats();
    const { data, isLoading, isError, refetch } = useCatalogCourses({
        page,
        limit,
        keyword: search || undefined,
        skill,
        levels: selectedLevels.length > 0 ? selectedLevels : undefined,
        price: selectedPriceRange.price,
        minPrice: selectedPriceRange.minPrice,
        maxPrice: selectedPriceRange.maxPrice,
        minRating: minRating || undefined,
        sort: sort !== "popular" ? sort : undefined,
    });

    const levelTabs = [
        { id: "all", label: "Tất cả trình độ", count: stats?.total ?? 0 },
        { id: "beginner", label: "Cơ bản A1-A2", count: stats?.beginner ?? 0 },
        {
            id: "intermediate",
            label: "Trung cấp B1-B2",
            count: stats?.intermediate ?? 0,
        },
        { id: "advanced", label: "Nâng cao C1", count: stats?.advanced ?? 0 },
    ];

    const courses = data?.data ?? [];
    const totalPages = data?.meta?.totalPages ?? 1;
    const totalItems = data?.meta?.total ?? 0;

    const scrollToResults = () => {
        const heading = resultsHeading.current;
        heading?.focus({ preventScroll: true });
        heading?.scrollIntoView({ block: "start" });
    };

    const changePage = (nextPage: number) => {
        if (page === nextPage) return;
        setPage(nextPage);
        scrollToResults();
    };

    const changePageSize = (nextLimit: number) => {
        setLimit(nextLimit);
        if (page === 1) scrollToResults();
    };

    const handleLevelTabClick = (tabId: string) => {
        setActiveLevelTab(tabId);
        if (tabId === "all") {
            setSelectedLevels([]);
        } else if (tabId === "beginner") {
            setSelectedLevels([1]);
        } else if (tabId === "intermediate") {
            setSelectedLevels([2]);
        } else if (tabId === "advanced") {
            setSelectedLevels([3]);
        }
        setPage(1);
    };

    const clearFilters = () => {
        updateSearch("", undefined);
        setSort("popular");
        setSelectedLevels([]);
        setActiveLevelTab("all");
        setPriceRange("all");
        setMinRating(0);
    };

    const activeFilterCount =
        selectedLevels.length +
        (skill ? 1 : 0) +
        (priceRange !== "all" ? 1 : 0) +
        (minRating > 0 ? 1 : 0);
    const firstResult = totalItems === 0 ? 0 : (page - 1) * limit + 1;

    function updateSearch(value: string, nextSkill: CatalogSkill | undefined) {
        const next = new URLSearchParams(params);
        if (value) next.set("q", value);
        else next.delete("q");
        if (nextSkill) next.set("skill", nextSkill);
        else next.delete("skill");
        setPageState({ search: value, skill: nextSkill, page: 1 });
        setParams(next, { replace: true, preventScrollReset: true });
    }

    return (
        <section className="client-page client-page-wide course-catalog-page py-7 sm:py-8">
            <CourseCatalogHero
                total={stats?.total}
                signedIn={isAuthenticated}
            />

            {/* 2. SEARCH & FILTER BAR */}
            <Card
                id="course-filters"
                className="course-catalog-filter-panel mb-7 scroll-mt-24 border-border"
            >
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] lg:items-center">
                    <div className="relative p-5 pb-3 lg:p-6 lg:pr-4">
                        <div className="relative">
                            <Search
                                className="course-catalog-search-icon"
                                size={18}
                                aria-hidden
                            />
                            <Input
                                className="course-catalog-control course-catalog-search"
                                type="search"
                                aria-label="Tìm khóa học"
                                placeholder="Tìm theo tên khóa học, kỹ năng hoặc mục tiêu…"
                                value={search}
                                onChange={(e) =>
                                    updateSearch(e.target.value, skill)
                                }
                            />
                        </div>
                    </div>
                    <div className="flex flex-col gap-2 px-5 pb-5 lg:border-l lg:border-m3-outline-variant/25 lg:px-6 lg:py-5">
                        <div className="flex items-center justify-between gap-3">
                            <span className="course-catalog-filter-label">
                                Sắp xếp khóa học
                            </span>
                            <div className="course-catalog-filter-label whitespace-nowrap">
                                <strong className="font-semibold">
                                    {totalItems}
                                </strong>{" "}
                                khóa học
                            </div>
                        </div>
                        <CourseSelect
                            label="Sắp xếp khóa học"
                            value={sort}
                            onChange={(e) => {
                                setSort(e);
                                setPage(1);
                            }}
                            options={[
                                ["popular", "Phổ biến nhất"],
                                ["newest", "Chương trình mới nhất"],
                                ["price-asc", "Giá: Thấp đến cao"],
                                ["price-desc", "Giá: Cao đến thấp"],
                            ]}
                        />
                        <p className="text-xs text-muted-foreground">
                            Hiển thị {firstResult}–
                            {Math.min(page * limit, totalItems)}
                        </p>
                    </div>
                </div>

                <div className="border-t border-border px-5 py-4 lg:px-6">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-sm font-semibold">
                            <Filter size={15} className="text-m3-primary" />
                            Lọc kết quả
                            {activeFilterCount > 0 && (
                                <span className="rounded-full bg-m3-primary-container px-2 py-0.5 text-[10px] text-white">
                                    {activeFilterCount} đang áp dụng
                                </span>
                            )}
                        </div>
                        {(activeFilterCount > 0 ||
                            search ||
                            sort !== "popular") && (
                            <button
                                onClick={clearFilters}
                                className="flex items-center gap-1 text-xs font-bold text-m3-primary hover:underline cursor-pointer"
                            >
                                <X size={14} /> Xóa tất cả
                            </button>
                        )}
                    </div>
                    {skill && (
                        <button
                            type="button"
                            className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-piemind-pink/15 px-3 py-1.5 text-xs font-bold text-[#a52c40] hover:bg-piemind-pink/25 dark:text-rose-200"
                            onClick={() => updateSearch(search, undefined)}
                            aria-label={`Bỏ lọc kỹ năng ${catalogSkills[skill]}`}
                        >
                            Kỹ năng · {catalogSkills[skill]}{" "}
                            <X size={13} aria-hidden />
                        </button>
                    )}
                    {skill && data && data.meta.skill !== skill && (
                        <p className="mb-3 text-xs text-muted-foreground">
                            Danh sách đang tìm theo từ khóa trên phiên bản máy
                            chủ hiện tại.
                        </p>
                    )}

                    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_auto_auto] xl:items-end">
                        <div className="min-w-0">
                            <p className="course-catalog-filter-label mb-2">
                                Trình độ CEFR
                            </p>
                            <div className="flex flex-wrap items-center gap-2 pb-1">
                                {levelTabs.map((tab) => (
                                    <button
                                        key={tab.id}
                                        aria-pressed={activeLevelTab === tab.id}
                                        onClick={() =>
                                            handleLevelTabClick(tab.id)
                                        }
                                        className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                                            activeLevelTab === tab.id
                                                ? "bg-m3-primary-container text-white shadow-sm"
                                                : "bg-m3-surface-container-lowest border border-m3-outline-variant/40 hover:border-m3-primary/50 text-m3-on-surface-variant hover:text-m3-on-surface"
                                        }`}
                                    >
                                        {tab.label}{" "}
                                        <span className="opacity-70">
                                            {tab.count}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <FilterChoice
                            label="Học phí"
                            value={priceRange}
                            options={priceRanges.map((range) => [
                                range.id,
                                range.label,
                            ])}
                            onChange={(value) => {
                                setPriceRange(value);
                                setPage(1);
                            }}
                        />
                        <FilterChoice
                            label="Đánh giá"
                            value={String(minRating)}
                            options={[
                                ["0", "Mọi đánh giá"],
                                ["5", "Từ 5 sao"],
                                ["4", "Từ 4 sao"],
                                ["3", "Từ 3 sao"],
                                ["2", "Từ 2 sao"],
                                ["1", "Từ 1 sao"],
                            ]}
                            onChange={(value) => {
                                setMinRating(Number(value));
                                setPage(1);
                            }}
                        />
                    </div>
                </div>
            </Card>

            {/* 3. COURSE GRID */}
            <section className="mb-8" aria-labelledby="course-results">
                <h2
                    ref={resultsHeading}
                    id="course-results"
                    tabIndex={-1}
                    className="mb-4 scroll-mt-24 rounded-sm text-2xl font-bold tracking-tight"
                >
                    Danh sách khóa học
                </h2>
                {isLoading ? (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {Array.from({ length: 8 }).map((_, i) => (
                            <div
                                key={i}
                                className="border border-primary/30 rounded-xl overflow-hidden"
                            >
                                <Skeleton className="h-48 w-full rounded-none" />
                                <div className="p-5 space-y-3">
                                    <Skeleton className="h-3 w-1/3" />
                                    <Skeleton className="h-4 w-3/4" />
                                    <Skeleton className="h-3 w-full" />
                                    <Skeleton className="h-3 w-2/3" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : isError ? (
                    <div className="grid justify-items-center gap-3 rounded-2xl border bg-card p-8 text-center">
                        <p className="font-semibold">
                            Chưa tải được danh sách khóa học.
                        </p>
                        <Button
                            variant="outline"
                            type="button"
                            onClick={() => void refetch()}
                        >
                            Thử lại
                        </Button>
                    </div>
                ) : courses.length > 0 ? (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {courses.map((course) => (
                            <CourseCard
                                key={course.id}
                                course={course}
                                enrollment={enrollments?.[course.id]}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-20">
                        <Search
                            size={48}
                            className="mx-auto text-m3-outline-variant mb-4"
                        />
                        <p className="text-m3-on-surface-variant text-lg font-semibold">
                            {skill
                                ? `Chưa có khóa học phù hợp với kỹ năng ${catalogSkills[skill]}`
                                : "Không tìm thấy khóa học nào"}
                        </p>
                        <div className="mt-4 flex flex-wrap justify-center gap-3 text-sm font-bold text-m3-primary">
                            {skill && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateSearch(
                                            catalogSkills[skill],
                                            undefined,
                                        )
                                    }
                                    className="cursor-pointer hover:underline"
                                >
                                    Tìm theo từ khóa {catalogSkills[skill]}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="cursor-pointer hover:underline"
                            >
                                Đặt lại bộ lọc
                            </button>
                        </div>
                    </div>
                )}
            </section>

            {/* 4. PAGINATION */}
            <Pagination
                page={page}
                onPageChange={changePage}
                totalPages={totalPages}
                totalItems={totalItems}
                itemLabel="khóa học"
                limit={limit}
                onLimitChange={changePageSize}
                limitOptions={[8, 16, 24, 48]}
                pageSizeSelectClassName="course-select"
            />
        </section>
    );
};

/* ─── Course Card (internal) ─── */
function CourseCard({
    course,
    enrollment,
}: {
    course: CatalogCourse;
    enrollment?: Enrollment;
}) {
    const info = levelMap[course.level] ?? levelMap[1];
    const enrolledLabel =
        (enrollment?.pricePaid ?? 0) > 0 ? "Đã mua" : "Đã ghi danh";

    return (
        <Link
            to={`/courses/${course.slug}`}
            className="group flex flex-col justify-between overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
            <div>
                {/* Image */}
                <div className="relative h-48 w-full overflow-hidden bg-m3-surface-container-high">
                    <div className="absolute inset-0 flex items-center justify-center">
                        <BookOpen
                            size={40}
                            className="text-m3-outline-variant"
                        />
                    </div>
                    {course.thumbnail && (
                        <img
                            alt={course.title}
                            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            src={course.thumbnail}
                            onError={hideBrokenImg}
                        />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs font-medium">
                        <span className="px-2 py-0.5 rounded-full bg-m3-secondary/80 backdrop-blur-sm text-m3-on-secondary font-bold">
                            CEFR {info.cefr}
                        </span>
                        <span className="flex items-center gap-1 bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">
                            <Star
                                size={12}
                                className="text-m3-tertiary-fixed fill-current"
                            />
                            {course.avgRating} ({course.reviewCount})
                        </span>
                    </div>
                </div>

                {/* Body */}
                <div className="p-5 space-y-2">
                    <span className="text-xs font-semibold text-m3-secondary">
                        {info.label}
                    </span>
                    <h3 className="text-lg font-semibold line-clamp-2 group-hover:text-m3-primary transition-colors leading-snug">
                        {course.title}
                    </h3>

                    {/* Instructor */}
                    <div className="pt-2 flex items-center gap-2">
                        <div className="relative w-6 h-6 shrink-0">
                            <div className="absolute inset-0 rounded-full bg-m3-surface-container-high flex items-center justify-center text-[10px] font-bold text-m3-on-surface">
                                {getInitials(course.instructorName)}
                            </div>
                            {course.instructorAvatar && (
                                <img
                                    alt={course.instructorName || ""}
                                    className="absolute inset-0 w-full h-full rounded-full object-cover"
                                    src={course.instructorAvatar}
                                    onError={hideBrokenImg}
                                />
                            )}
                        </div>
                        <span className="text-xs text-m3-on-surface-variant font-medium">
                            {course.instructorName || "Giảng viên"}
                        </span>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className="p-5 pt-0">
                <div className="flex items-baseline justify-between mb-3">
                    <span className="font-bold text-lg text-m3-on-surface">
                        {enrollment ? (
                            <span className="course-catalog-owned-label">
                                <CircleCheck className="size-4" aria-hidden />
                                {enrolledLabel}
                            </span>
                        ) : course.price === 0 ? (
                            "Miễn phí"
                        ) : (
                            formatPrice(course.price)
                        )}
                    </span>
                    {!enrollment && course.price === 0 && (
                        <span className="text-[11px] font-bold text-m3-secondary bg-m3-secondary-fixed/50 px-2 py-0.5 rounded-full">
                            Bài học 1 miễn phí
                        </span>
                    )}
                </div>
                <span
                    className={
                        buttonVariants({
                            size: "sm",
                            variant: enrollment ? "outline" : "default",
                        }) +
                        " w-full rounded-lg " +
                        (enrollment
                            ? "course-catalog-action-outline"
                            : "course-catalog-action")
                    }
                >
                    {enrollment
                        ? "Vào học"
                        : course.price === 0
                          ? "Bắt đầu học miễn phí"
                          : "Xem khóa học"}
                    <ArrowRight className="size-4" aria-hidden />
                </span>
            </div>
        </Link>
    );
}

function FilterChoice({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: string;
    options: string[][];
    onChange: (value: string) => void;
}) {
    return (
        <div className="min-w-[175px]">
            <p className="course-catalog-filter-label mb-2">{label}</p>
            <CourseSelect
                label={label}
                value={value}
                options={options}
                onChange={onChange}
            />
        </div>
    );
}
