import { Eye, FileText, Pencil, Star } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "../ui/button";
import {
  blogDate,
  blogDateTime,
  isDeletableBlogDraft,
  safeWebUrl,
  type BlogApi,
  type StudioPost,
} from "./model";
import { BlogDeleteDialog } from "./studio-delete-dialog";
import { BlogStatus } from "./ui";

export function BlogPostList({
  posts,
  admin,
  api,
  onDeleted,
}: {
  posts: StudioPost[];
  admin: boolean;
  api: BlogApi;
  onDeleted?: () => void;
}) {
  return (
    <div className="grid gap-3">
      {posts.map((post) => {
        const cover = safeWebUrl(post.coverUrl);
        const title = post.title || "Bài chưa đặt tên";
        const editable = post.status === "DRAFT" || post.status === "REJECTED";
        const editing = editable || post.status === "PUBLISHED";
        const label = editable
          ? "Chỉnh sửa"
          : post.status === "PUBLISHED"
            ? "Xem và sửa"
            : admin && post.status === "PENDING_REVIEW"
              ? "Kiểm duyệt"
              : "Xem bài";
        const Icon = editing ? Pencil : Eye;
        const entry = "/blog/" + post.id;
        return (
          <article
            key={post.id}
            className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
          >
            <div className="flex min-w-0 items-start gap-4">
              <div className="blog-studio-icon grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl sm:size-16">
                {cover ? (
                  <img
                    className="h-full w-full object-cover"
                    src={cover}
                    alt=""
                    loading="lazy"
                  />
                ) : (
                  <FileText className="size-5" aria-hidden />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <BlogStatus status={post.status} />
                  {post.featured && (
                    <Star
                      className="size-3.5 fill-current text-amber-500"
                      aria-label="Nổi bật"
                    />
                  )}
                </div>
                <h2 className="mt-1.5 break-words text-base font-bold">
                  <Link
                    className="hover:text-[var(--blog-action-text)] hover:underline"
                    to={entry}
                  >
                    {title}
                  </Link>
                </h2>
                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {admin && <span>{post.author.name}</span>}
                  {post.category && <span>{post.category.name}</span>}
                  <span>Bản {post.revision}</span>
                  <time dateTime={post.updatedAt}>
                    Cập nhật {blogDate(post.updatedAt)}
                  </time>
                  {post.isPublic && (
                    <span>
                      {Number(post.views).toLocaleString("vi-VN")} lượt xem
                    </span>
                  )}
                </p>
                {post.latestAdminEdit && (
                  <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span className="font-semibold text-[var(--blog-action-text)]">
                      Admin đã chỉnh sửa
                    </span>
                    <span className="text-muted-foreground [overflow-wrap:anywhere]">
                      {post.latestAdminEdit.editorName}
                    </span>
                    <time
                      className="text-muted-foreground"
                      dateTime={post.latestAdminEdit.editedAt}
                    >
                      {blogDateTime(post.latestAdminEdit.editedAt)}
                    </time>
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-self-end">
              <Link
                className={
                  buttonVariants({
                    variant: editable ? "default" : "outline",
                    size: "sm",
                  }) +
                  ` blog-studio-button--${editable ? "default" : "outline"} w-fit sm:justify-self-end`
                }
                to={entry}
                aria-label={label + ": " + title}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </Link>
              {isDeletableBlogDraft(post) && (
                <BlogDeleteDialog
                  api={api}
                  id={post.id}
                  title={title}
                  draft
                  onDeleted={onDeleted}
                />
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
