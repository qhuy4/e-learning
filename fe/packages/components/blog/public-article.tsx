import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Link2 } from "lucide-react";
import { Button } from "../ui/button";
import { BlogArticleContent, blogHeadings } from "./article-content";
import { BlogPostCard } from "./public-blog";
import { BlogSkeleton, BlogState } from "./ui";
import {
  blogDate,
  blogError,
  safeWebUrl,
  type Article,
  type BlogApi,
} from "./model";

function useArticleMetadata(article: Article) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = (article.seoTitle || article.title) + " | PiEMind";
    const current: HTMLElement[] = [];
    const reset: (() => void)[] = [];
    const metadata = [
      {
        attribute: "name",
        key: "description",
        value: article.seoDescription || article.excerpt,
      },
      { attribute: "property", key: "og:type", value: "article" },
      {
        attribute: "property",
        key: "og:title",
        value: article.seoTitle || article.title,
      },
      {
        attribute: "property",
        key: "og:description",
        value: article.seoDescription || article.excerpt,
      },
      {
        attribute: "property",
        key: "og:image",
        value: safeWebUrl(article.coverUrl),
      },
      {
        attribute: "property",
        key: "og:url",
        value: window.location.origin + "/blog/" + article.slug,
      },
    ];
    for (const { attribute, key, value } of metadata) {
      if (!value) continue;
      const existing = document.head.querySelector<HTMLMetaElement>(
        `meta[${attribute}="${key}"]`,
      );
      if (existing) {
        const old = existing.content;
        existing.content = value;
        reset.push(() => {
          existing.content = old;
        });
      } else {
        const meta = document.createElement("meta");
        meta.setAttribute(attribute, key);
        meta.content = value;
        document.head.append(meta);
        current.push(meta);
      }
    }
    return () => {
      document.title = previousTitle;
      reset.forEach((restore) => restore());
      current.forEach((node) => node.remove());
    };
  }, [article]);
}

function PublicArticleContent({
  article,
  api,
}: {
  article: Article;
  api: BlogApi;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [share, setShare] = useState("");
  const headings = blogHeadings(article.content);
  const cover = safeWebUrl(article.coverUrl);
  const authorInitials = article.author.name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
  useArticleMetadata(article);

  useEffect(() => {
    const update = () => {
      const bounds = contentRef.current?.getBoundingClientRect();
      if (!bounds) return;
      const top = Math.min(window.innerHeight * 0.35, 260);
      const next = Math.max(
        0,
        Math.min(
          100,
          Math.round(
            ((top - bounds.top) /
              Math.max(1, bounds.height - window.innerHeight * 0.45)) *
              100,
          ),
        ),
      );
      setProgress(next);
    };
    update();
    const content = contentRef.current;
    const resize = new ResizeObserver(update);
    if (content) resize.observe(content);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      resize.disconnect();
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (document.visibilityState === "visible")
        void api.view(article.slug).catch(() => undefined);
    }, 1600);
    return () => {
      clearTimeout(timer);
    };
  }, [api, article.slug]);

  async function shareArticle() {
    const url = window.location.origin + "/blog/" + article.slug;
    try {
      if (navigator.share) await navigator.share({ title: article.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setShare("Đã sao chép liên kết");
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setShare(url);
    }
  }

  return (
    <article className="client-page blog-reader min-w-0 pb-16">
      <div
        className="fixed inset-x-0 top-0 z-[70] h-0.5 bg-muted"
        role="progressbar"
        aria-label="Tiến độ đọc"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full bg-primary" style={{ width: progress + "%" }} />
      </div>
      <div className="pt-4 sm:pt-6">
        <Link
          to="/blog"
          className="mb-4 inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Quay lại danh sách bài viết
        </Link>
      </div>
      <header className="blog-panel blog-panel-inset mb-6 py-7 sm:mb-8 sm:py-10">
        {article.category && (
          <Link
            to={"/blog?category=" + encodeURIComponent(article.category.slug)}
            className="inline-flex rounded-full border bg-background px-3 py-1 text-sm font-semibold hover:border-primary hover:underline"
          >
            {article.category.name}
          </Link>
        )}
        <h1 className="blog-display mt-3 max-w-4xl break-words text-balance text-4xl leading-[1.04] sm:text-5xl lg:text-6xl">
          {article.title}
        </h1>
        {article.excerpt && (
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted-foreground">
            {article.excerpt}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2 font-bold text-foreground">
            {authorInitials && (
              <span
                aria-hidden
                className="grid size-8 place-items-center rounded-full border bg-background text-xs"
              >
                {authorInitials}
              </span>
            )}
            {article.author.name}
          </span>
          {article.publishedAt && (
            <time dateTime={article.publishedAt}>
              Xuất bản {blogDate(article.publishedAt)}
            </time>
          )}
          {article.updatedAt && (
            <time dateTime={article.updatedAt}>
              Cập nhật {blogDate(article.updatedAt)}
            </time>
          )}
          <Button
            variant="outline"
            size="sm"
            className="sm:ml-auto"
            onClick={() => void shareArticle()}
          >
            <Link2 className="size-4" />
            Chia sẻ
          </Button>
        </div>
        {share && (
          <p
            role="status"
            className="mt-2 break-all text-xs text-muted-foreground"
          >
            {share}
          </p>
        )}
      </header>
      {cover && (
        <img
          src={cover}
          alt=""
          className="blog-panel mb-8 aspect-video max-h-[38rem] w-full object-cover sm:mb-10"
        />
      )}
      <div
        className={`blog-reading-grid mx-auto w-full ${headings.length ? "blog-reading-grid-with-toc" : "max-w-[82ch]"}`}
      >
        {headings.length > 0 && (
          <aside className="min-w-0">
            <details
              open
              className="blog-panel p-4 lg:sticky lg:top-24 lg:max-h-[70vh] lg:overflow-auto"
            >
              <summary className="cursor-pointer font-semibold">
                Mục lục
              </summary>
              <nav
                aria-label="Mục lục bài viết"
                className="mt-3 grid gap-2 text-sm"
              >
                {headings.map((heading) => (
                  <a
                    key={heading.id}
                    href={"#" + heading.id}
                    className="break-words rounded-md py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    style={{
                      paddingLeft:
                        Math.max(0, Math.min(3, heading.level - 2)) * 0.55 +
                        "rem",
                    }}
                  >
                    {heading.text}
                  </a>
                ))}
              </nav>
            </details>
          </aside>
        )}
        <div
          ref={contentRef}
          className="blog-panel blog-panel-inset min-w-0 py-5 sm:py-8"
        >
          <BlogArticleContent content={article.content} />
          {article.tags.length > 0 && (
            <div
              className="mt-8 flex flex-wrap gap-2"
              aria-label="Thẻ bài viết"
            >
              {article.tags.map((tag) => (
                <Link
                  to={"/blog?tag=" + encodeURIComponent(tag.slug)}
                  key={tag.id}
                  className="rounded-full bg-muted px-3 py-1.5 text-sm text-muted-foreground hover:text-primary"
                >
                  #{tag.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
      {!!article.relatedPosts.length && (
        <section className="mt-14 grid gap-5 border-t pt-8">
          <h2 className="blog-display text-3xl font-semibold">
            Bài viết liên quan
          </h2>
          <div className="blog-post-grid">
            {article.relatedPosts.map((post) => (
              <BlogPostCard key={post.id} post={post} />
            ))}
          </div>
        </section>
      )}
      {!!article.relatedCourses.length && (
        <section className="mt-12 grid gap-4 border-t pt-8">
          <h2 className="blog-display text-3xl font-semibold">
            Khóa học liên quan
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {article.relatedCourses.map((course) => {
              const image = safeWebUrl(course.thumbnail);
              return (
                <Link
                  key={course.id}
                  to={"/courses/" + course.slug}
                  className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3 text-sm font-semibold hover:border-primary"
                >
                  {image && (
                    <img
                      src={image}
                      alt=""
                      loading="lazy"
                      className="size-14 shrink-0 rounded-lg object-cover"
                    />
                  )}
                  {course.title}
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </article>
  );
}

export function PublicBlogArticle({ api }: { api: BlogApi }) {
  const { slug = "" } = useParams();
  const query = useQuery({
    queryKey: ["blog", "article", slug],
    queryFn: () => api.article(slug),
  });
  if (query.isPending)
    return (
      <div className="client-page py-6 sm:py-8">
        <BlogSkeleton count={1} />
      </div>
    );
  if (query.isError)
    return (
      <div className="client-page py-6 sm:py-8">
        <BlogState
          title="Không mở được bài viết"
          detail={blogError(query.error)}
          retry={() => void query.refetch()}
        >
          <Link to="/blog" className="text-sm underline">
            Xem danh sách bài viết
          </Link>
        </BlogState>
      </div>
    );
  return (
    <PublicArticleContent key={query.data.id} api={api} article={query.data} />
  );
}
