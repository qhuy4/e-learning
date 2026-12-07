import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type FormEvent,
} from "react";
import {
    ArrowRight,
    BookOpen,
    ChevronRight,
    Newspaper,
    Search,
    X,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import {
    blogApi,
    safeWebUrl,
    type PostSummary,
} from "@fe/components/blog/model";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogTitle,
    DialogTrigger,
} from "@fe/components/ui/dialog";
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@fe/components/ui/tabs";
import { useI18n } from "@/i18n/use-i18n";
import { api } from "@/shared/lib/axios";
import { courseCatalogService } from "@/features/courses/services/course-catalog.service";
import "./site-search.css";

type Scope = "courses" | "blog";
const blog = blogApi(api);
const previewLimit = 4;

export function SiteSearch({ onOpen }: { onOpen: () => void }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [debouncedQuery, setDebouncedQuery] = useState("");
    const [scope, setScope] = useState<Scope>("courses");
    const inputRef = useRef<HTMLInputElement>(null);
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { lang } = useI18n();
    const english = lang === "en";
    const label = english ? "Search" : "Tìm kiếm";
    const scopeLabels = {
        courses: english ? "Courses" : "Khóa học",
        blog: english ? "Articles" : "Bài viết",
    };
    const keyword = query.trim();
    const ready = open && keyword.length > 0 && keyword === debouncedQuery;
    const results = useQuery({
        queryKey: ["site-search", scope, debouncedQuery, lang],
        enabled: ready,
        staleTime: 30_000,
        queryFn: async () => {
            if (scope === "blog") {
                const page = await blog.list<PostSummary>(false, {
                    q: debouncedQuery,
                    limit: previewLimit,
                });
                return {
                    total: page.total,
                    items: page.items.map((post) => ({
                        title: post.title,
                        to: "/blog/" + post.slug,
                        image: safeWebUrl(post.coverUrl),
                        detail: [
                            post.category?.name,
                            `${post.readingMinutes} ${english ? "min read" : "phút đọc"}`,
                        ]
                            .filter(Boolean)
                            .join(" · "),
                    })),
                };
            }
            const page = await courseCatalogService.getCatalog({
                keyword: debouncedQuery,
                limit: previewLimit,
            });
            return {
                total: page.meta.total,
                items: page.data.map((course) => ({
                    title: course.title,
                    to: "/courses/" + course.slug,
                    image: course.thumbnail,
                    detail: course.instructorName,
                })),
            };
        },
    });

    const changeOpen = useCallback(
        (next: boolean) => {
            if (next) {
                setQuery("");
                setDebouncedQuery("");
                setScope(
                    pathname === "/blog" || pathname.startsWith("/blog/")
                        ? "blog"
                        : "courses",
                );
                onOpen();
            }
            setOpen(next);
        },
        [onOpen, pathname],
    );

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedQuery(keyword), 250);
        return () => window.clearTimeout(timer);
    }, [keyword]);

    useEffect(() => {
        function openWithShortcut(event: KeyboardEvent) {
            if (
                !(event.ctrlKey || event.metaKey) ||
                event.key.toLowerCase() !== "k"
            )
                return;
            event.preventDefault();
            if (!open) changeOpen(true);
        }
        window.addEventListener("keydown", openWithShortcut);
        return () => window.removeEventListener("keydown", openWithShortcut);
    }, [changeOpen, open]);

    const allResults =
        "/" +
        scope +
        "?" +
        new URLSearchParams({ q: keyword }) +
        (scope === "blog" ? "#blog-articles" : "#course-filters");
    const ResultIcon = scope === "blog" ? Newspaper : BookOpen;
    const resultData = ready ? results.data : undefined;

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!keyword) return;
        changeOpen(false);
        navigate(allResults);
    }

    return (
        <Dialog open={open} onOpenChange={changeOpen}>
            <DialogTrigger
                render={
                    <button
                        type="button"
                        className="site-header-search"
                        aria-label={label}
                    />
                }
            >
                <Search className="size-[18px] shrink-0" aria-hidden />
                <span className="site-header-search-copy">
                    {english
                        ? "Search courses, articles"
                        : "Tìm khóa học, bài viết"}
                </span>
                <kbd className="site-header-search-shortcut" aria-hidden>
                    Ctrl K
                </kbd>
            </DialogTrigger>
            <DialogContent
                className="site-search-dialog"
                initialFocus={inputRef}
                showCloseButton={false}
            >
                <DialogTitle className="sr-only">{label}</DialogTitle>
                <form
                    role="search"
                    onSubmit={submit}
                    className="site-search-field"
                >
                    <Search className="size-5 shrink-0" aria-hidden />
                    <input
                        ref={inputRef}
                        type="search"
                        aria-label={
                            english ? "Search keyword" : "Từ khóa tìm kiếm"
                        }
                        placeholder={
                            english
                                ? "Search courses, articles…"
                                : "Tìm khóa học, bài viết…"
                        }
                        value={query}
                        maxLength={100}
                        onChange={(event) =>
                            setQuery(event.currentTarget.value)
                        }
                    />
                    {query && (
                        <button
                            type="button"
                            aria-label={
                                english ? "Clear keyword" : "Xóa từ khóa"
                            }
                            onClick={() => {
                                setQuery("");
                                inputRef.current?.focus();
                            }}
                        >
                            <X className="size-4" aria-hidden />
                        </button>
                    )}
                    <DialogClose
                        className="site-search-escape"
                        aria-label={english ? "Close search" : "Đóng tìm kiếm"}
                    >
                        Esc
                    </DialogClose>
                </form>
                <Tabs
                    value={scope}
                    onValueChange={setScope}
                    className="min-h-0 gap-0"
                >
                    <TabsList
                        variant="line"
                        aria-label={english ? "Search in" : "Tìm trong"}
                        className="site-search-tabs"
                    >
                        <TabsTrigger value="courses">
                            <BookOpen aria-hidden />
                            {scopeLabels.courses}
                        </TabsTrigger>
                        <TabsTrigger value="blog">
                            <Newspaper aria-hidden />
                            {scopeLabels.blog}
                        </TabsTrigger>
                    </TabsList>
                    <TabsContent value={scope} className="site-search-results">
                        {resultData && resultData.items.length > 0 ? (
                            <>
                                <div className="site-search-results-heading">
                                    <h2>
                                        {scopeLabels[scope]}{" "}
                                        <span>({resultData.total})</span>
                                    </h2>
                                    <Link
                                        to={allResults}
                                        onClick={() => changeOpen(false)}
                                    >
                                        {english ? "View all" : "Xem tất cả"}{" "}
                                        <ArrowRight
                                            className="size-3.5"
                                            aria-hidden
                                        />
                                    </Link>
                                </div>
                                <ul>
                                    {resultData.items.map(
                                        ({ title, to, image, detail }) => (
                                            <li key={to}>
                                                <Link
                                                    to={to}
                                                    onClick={() =>
                                                        changeOpen(false)
                                                    }
                                                    className="site-search-result"
                                                >
                                                    <span className="site-search-thumb">
                                                        <ResultIcon
                                                            className="size-5"
                                                            aria-hidden
                                                        />
                                                        {image && (
                                                            <img
                                                                src={image}
                                                                alt=""
                                                                onError={(
                                                                    event,
                                                                ) => {
                                                                    event.currentTarget.hidden = true;
                                                                }}
                                                            />
                                                        )}
                                                    </span>
                                                    <span className="min-w-0 grow">
                                                        <span className="block line-clamp-2 font-semibold">
                                                            {title}
                                                        </span>
                                                        {detail && (
                                                            <span className="block truncate text-xs text-muted-foreground">
                                                                {detail}
                                                            </span>
                                                        )}
                                                    </span>
                                                    <ChevronRight
                                                        className="size-4 shrink-0 text-muted-foreground"
                                                        aria-hidden
                                                    />
                                                </Link>
                                            </li>
                                        ),
                                    )}
                                </ul>
                            </>
                        ) : (
                            <p className="site-search-status" role="status">
                                {!keyword
                                    ? english
                                        ? "Enter a keyword to search."
                                        : "Nhập từ khóa để tìm kiếm."
                                    : !ready || results.isPending
                                      ? english
                                          ? "Searching…"
                                          : "Đang tìm…"
                                      : results.isError
                                        ? english
                                            ? "Could not load results."
                                            : "Chưa tải được kết quả."
                                        : english
                                          ? "No matching results."
                                          : "Không tìm thấy kết quả phù hợp."}
                            </p>
                        )}
                    </TabsContent>
                </Tabs>
                <div className="site-search-footer">
                    <kbd>Enter</kbd>{" "}
                    {english ? "View all results" : "Xem tất cả kết quả"}
                    <kbd>Esc</kbd> {english ? "Close" : "Đóng"}
                </div>
            </DialogContent>
        </Dialog>
    );
}
