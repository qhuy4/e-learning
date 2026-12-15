import { useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenText,
  CalendarDays,
  Clock3,
  LayoutGrid,
  Tag,
} from "lucide-react";
import { Button } from "../ui/button";
import {
  blogDate,
  blogError,
  safeWebUrl,
  type BlogApi,
  type PostSummary,
} from "./model";
import { BlogPagination, BlogSkeleton, BlogState } from "./ui";
import "./blog.css";

export function BlogPostCard({
  post,
  featured = false,
}: {
  post: PostSummary;
  featured?: boolean;
}) {
  const cover = safeWebUrl(post.coverUrl);
  return (
    <article
      className={`group relative flex h-full min-w-0 flex-col overflow-hidden focus-within:ring-2 focus-within:ring-ring ${featured ? "blog-featured-card rounded-2xl border bg-card transition-[border-color,box-shadow] hover:border-primary/55 lg:grid lg:grid-cols-[1fr_1.05fr]" : "blog-panel blog-post-card transition-colors"}`}
    >
      {cover ? (
        <div
          className={`overflow-hidden bg-muted ${featured ? "" : "blog-post-media"}`}
        >
          <img
            src={cover}
            alt=""
            loading={featured ? "eager" : "lazy"}
            className={`w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.02] ${featured ? "aspect-[16/9] lg:h-full" : "h-full"}`}
          />
        </div>
      ) : (
        <div
          className={`blog-cover-fallback grid place-items-center text-foreground/75 ${featured ? "min-h-52" : "blog-post-media"}`}
        >
          <BookOpenText className="size-9" aria-hidden />
        </div>
      )}
      <div
        className={`flex min-w-0 flex-1 flex-col ${featured ? "justify-center gap-3 p-6 md:p-9" : "gap-2.5 p-4"}`}
      >
        {post.category && (
          <span className="blog-post-category">
            <Tag className="size-3" aria-hidden />
            {post.category.name}
          </span>
        )}
        <h3
          className={`blog-display leading-tight ${featured ? "text-2xl font-semibold sm:text-3xl" : "text-xl"}`}
        >
          <Link
            className="break-words after:absolute after:inset-0 hover:underline hover:decoration-primary hover:underline-offset-4"
            to={"/blog/" + post.slug}
          >
            {post.title}
          </Link>
        </h3>
        {post.excerpt && (
          <p
            className={`text-sm leading-relaxed text-muted-foreground ${featured ? "line-clamp-3" : "line-clamp-2"}`}
          >
            {post.excerpt}
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {post.author.name}
          </span>
          <time
            className="inline-flex items-center gap-1"
            dateTime={post.publishedAt ?? undefined}
          >
            <CalendarDays className="size-3" aria-hidden />
            {blogDate(post.publishedAt)}
          </time>
          <span className="inline-flex items-center gap-1">
            <Clock3 className="size-3" aria-hidden />
            {post.readingMinutes} phút
          </span>
          <span className="ml-auto grid size-8 place-items-center rounded-full border bg-background text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <ArrowUpRight className="size-4" aria-hidden />
          </span>
        </div>
      </div>
    </article>
  );
}

export function PublicBlog({ api }: { api: BlogApi }) {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const tag = params.get("tag") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const browsing = !q && !category && !tag && page === 1;
  const terms = useQuery({ queryKey: ["blog", "terms"], queryFn: api.terms });
  const posts = useQuery({
    queryKey: ["blog", "public", q, category, tag, page],
    queryFn: () =>
      api.list<PostSummary>(false, {
        q: q || undefined,
        category: category || undefined,
        tag: tag || undefined,
        page,
      }),
  });
  const featured = useQuery({
    queryKey: ["blog", "featured"],
    queryFn: api.featured,
    enabled: browsing,
  });
  const activeTag = terms.data?.find(
    (term) => term.slug === tag && term.kind === "tag",
  );
  const categories =
    terms.data?.filter((term) => term.kind === "category") ?? [];
  const hasFilters = Boolean(q || category || tag);

  function filter(key: string, value: string) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== "page") next.delete("page");
      return next;
    });
  }

  function scrollToArticles() {
    resultsHeading.current?.focus({ preventScroll: true });
    resultsHeading.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="blog-index client-page client-page-wide min-w-0 pt-5 pb-16 sm:pt-7">
      <header className="blog-editorial-hero">
        <div className="blog-hero-layout">
          <div className="min-w-0">
            <p className="blog-hero-label">
              <BookOpenText className="size-4" aria-hidden />
              Bài viết PiEMind
            </p>
            <h1 className="blog-display blog-hero-title">
              Góc học tiếng Anh <span>và phát triển kỹ năng</span>
            </h1>
            <p className="client-page-description blog-hero-description">
              Tìm phương pháp học, tài liệu luyện tập và kinh nghiệm từ giảng
              viên PiEMind để áp dụng vào việc học tiếng Anh mỗi ngày.
            </p>
            <a href="#blog-articles" className="blog-hero-jump">
              <BookOpenText className="size-[18px]" aria-hidden />
              Khám phá bài viết <ArrowRight className="size-4" aria-hidden />
            </a>
          </div>
          <div className="blog-hero-illustration" aria-hidden>
            <img
              src="/blog-study-illustration.png"
              alt=""
              width={2172}
              height={724}
              fetchPriority="high"
            />
          </div>
        </div>
      </header>
      <div className="grid min-w-0 gap-6 pt-4 sm:gap-7 sm:pt-5">
        {(categories.length > 0 || terms.isError || category || tag) && (
          <nav
            className="flex flex-wrap items-center gap-2.5 border-b pb-3.5"
            aria-label="Danh mục bài viết"
          >
            <Button
              size="sm"
              className="blog-category-chip"
              aria-pressed={!category}
              variant={!category ? "default" : "outline"}
              onClick={() => filter("category", "")}
            >
              <LayoutGrid className="size-4" aria-hidden />
              Tất cả
            </Button>
            {categories.map((term) => (
              <Button
                key={term.id}
                size="sm"
                className="blog-category-chip"
                aria-pressed={category === term.slug}
                variant={category === term.slug ? "default" : "outline"}
                onClick={() => filter("category", term.slug)}
              >
                <Tag className="size-4" aria-hidden />
                {term.name}
              </Button>
            ))}
            {terms.isError && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void terms.refetch()}
              >
                Tải lại danh mục
              </Button>
            )}
            {tag && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => filter("tag", "")}
              >
                #{activeTag?.name ?? tag} ×
              </Button>
            )}
          </nav>
        )}
        {browsing && featured.isPending && <BlogSkeleton count={1} />}
        {browsing && featured.isError && (
          <BlogState
            title="Không tải được bài nổi bật"
            retry={() => void featured.refetch()}
          />
        )}
        {browsing && !!featured.data?.length && (
          <section className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="blog-display blog-section-title text-2xl sm:text-3xl">
                Bài viết nổi bật
              </h2>
              <a href="#blog-articles" className="blog-section-link">
                Xem danh sách <ArrowRight className="size-4" aria-hidden />
              </a>
            </div>
            <BlogPostCard post={featured.data[0]} featured />
            {featured.data.length > 1 && (
              <div className="blog-post-grid">
                {featured.data.slice(1).map((post) => (
                  <BlogPostCard key={post.id} post={post} />
                ))}
              </div>
            )}
          </section>
        )}
        <section
          id="blog-articles"
          aria-labelledby="blog-articles-heading"
          className="grid scroll-mt-24 gap-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              ref={resultsHeading}
              id="blog-articles-heading"
              tabIndex={-1}
              className="blog-display blog-section-title scroll-mt-24 text-2xl sm:text-3xl"
            >
              {hasFilters ? "Kết quả tìm kiếm" : "Bài viết mới nhất"}
            </h2>
            <div className="flex items-center gap-2">
              {posts.data && (
                <span className="text-sm text-muted-foreground">
                  {posts.data.total} bài viết
                </span>
              )}
              {hasFilters && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setParams({})}
                >
                  Xóa bộ lọc
                </Button>
              )}
            </div>
          </div>
          {q && (
            <p className="text-sm text-muted-foreground">
              Từ khóa{" "}
              <strong className="break-words text-foreground">{q}</strong>
            </p>
          )}
          {posts.isPending ? (
            <BlogSkeleton />
          ) : posts.isError ? (
            <BlogState
              title="Không tải được bài viết"
              detail={blogError(posts.error)}
              retry={() => void posts.refetch()}
            />
          ) : !posts.data?.items.length ? (
            <BlogState
              title={
                hasFilters ? "Chưa có bài viết phù hợp" : "Chưa có bài viết"
              }
              detail={
                hasFilters
                  ? "Thử từ khóa khác hoặc xóa bộ lọc."
                  : "Bài viết sẽ xuất hiện tại đây sau khi được xuất bản."
              }
            />
          ) : (
            <div className="blog-post-grid">
              {posts.data.items.map((post) => (
                <BlogPostCard key={post.id} post={post} />
              ))}
            </div>
          )}
          {posts.data && (
            <BlogPagination
              {...posts.data}
              onPage={(next) => {
                filter("page", String(next));
                scrollToArticles();
              }}
            />
          )}
        </section>
      </div>
    </div>
  );
}
