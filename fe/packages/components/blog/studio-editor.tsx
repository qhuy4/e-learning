import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Eye, History, Pencil, Star } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useBlocker, useNavigate, useParams } from "react-router";
import { BlogButton as Button } from "./studio-controls";
import { BlogArticleContent } from "./article-content";
import { BlogEditor } from "./editor";
import { BlogDeleteDialog } from "./studio-delete-dialog";
import { BlogPostSettings } from "./studio-post-settings";
import { AdminEditHistory, AdminEditReasonDialog } from "./studio-admin-edit";
import { BlogSkeleton, BlogState, BlogStatus } from "./ui";
import { useBlogAutosave } from "./use-autosave";
import {
  blogDate,
  blogError,
  isDeletableBlogDraft,
  safeWebUrl,
  type Action,
  type AdminEdit,
  type BlogApi,
  type PostContent,
  type Term,
  type Work,
} from "./model";

function BlogWorkEditor({
  api,
  admin,
  post,
  terms,
  reload,
  publicUrl,
}: {
  api: BlogApi;
  admin: boolean;
  post: Work;
  terms: Term[];
  reload: () => Promise<unknown>;
  publicUrl: string;
}) {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [preview, setPreview] = useState(false);
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [askingEditReason, setAskingEditReason] = useState(false);
  const [adminEdits, setAdminEdits] = useState(post.adminEdits ?? []);
  const deleted = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requiresEditReason = admin && post.requiresEditReason;
  const recordAdminEdit = useCallback(
    (edit: AdminEdit) => {
      setAdminEdits((items) => [edit, ...items]);
      void cache.invalidateQueries({ queryKey: ["blog", "studio"] });
      void cache.invalidateQueries({
        queryKey: ["blog", "work", post.id],
        refetchType: "none",
      });
    },
    [cache, post.id],
  );
  const initial: PostContent = {
    title: post.title,
    excerpt: post.excerpt,
    coverUrl: post.coverUrl,
    content: post.content,
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
    categoryId: post.categoryId ? Number(post.categoryId) : null,
    tagIds: post.tagIds.map(Number),
    courseIds: post.courseIds.map(Number),
  };
  const {
    document,
    patch,
    flush,
    saveState,
    error: saveError,
    hasSaved,
  } = useBlogAutosave(api, post, initial, {
    manual: requiresEditReason,
    onAdminEdit: recordAdminEdit,
  });
  const blocker = useBlocker(() => saveState !== "saved" && !deleted.current);
  const editable =
    post.status === "DRAFT" ||
    post.status === "REJECTED" ||
    (requiresEditReason && post.status === "PENDING_REVIEW");
  const actionDisabled = busy || (requiresEditReason && saveState !== "saved");
  const hasTitle = document.title.trim().length > 0;
  const cover = safeWebUrl(document.coverUrl);

  async function action(name: Action) {
    if (actionDisabled) return;
    setError("");
    setBusy(true);
    try {
      const version = await flush();
      await api.action(post.id, name, {
        revisionId: Number(post.revisionId),
        version,
        reason: name === "reject" ? reason.trim() : undefined,
      });
      void cache.invalidateQueries({ queryKey: ["blog", "studio"] });
      void cache.invalidateQueries({ queryKey: ["blog", "stats"] });
      setRejecting(false);
      setReason("");
      await reload();
    } catch (error) {
      setError(blogError(error));
    } finally {
      setBusy(false);
    }
  }

  async function saveAdminEdit(editReason: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await flush(editReason);
      setAskingEditReason(false);
    } catch (error) {
      setError(blogError(error));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (blocker.state !== "blocked" || requiresEditReason) return;
    let active = true;
    void flush()
      .then(() => {
        if (active) blocker.proceed();
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [blocker, flush, requiresEditReason]);

  return (
    <section className="blog-studio mx-auto grid min-w-0 max-w-7xl gap-5 p-4 sm:p-7">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/blog"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Bài viết
          </Link>
          <BlogStatus status={post.status} />
          <span className="text-sm text-muted-foreground">
            Phiên bản {post.revision}
          </span>
          {requiresEditReason && (
            <span className="text-sm text-muted-foreground">
              Tác giả{" "}
              <strong className="font-semibold text-foreground">
                {post.author.name}
              </strong>
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {editable && (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-1 text-xs text-muted-foreground"
            >
              {saveState === "saved" && (
                <Check className="size-3.5" aria-hidden />
              )}
              {
                {
                  saved: requiresEditReason ? "Đã lưu" : "Đã lưu nháp",
                  dirty: "Chưa lưu",
                  saving: "Đang lưu…",
                  error: "Lưu thất bại",
                }[saveState]
              }
            </span>
          )}
          {post.isPublic && (
            <a
              className="px-2 text-sm font-medium text-[var(--blog-action-text)] hover:underline"
              href={publicUrl.replace(/\/$/, "") + "/blog/" + post.slug}
              target="_blank"
              rel="noreferrer"
            >
              Xem bản công khai
            </a>
          )}
          {editable && (
            <>
              <Button
                variant="outline"
                disabled={busy}
                type="button"
                onClick={() => setPreview(!preview)}
              >
                <Eye className="size-4" />
                {preview ? "Về trình soạn thảo" : "Xem trước"}
              </Button>
              <Button
                variant="outline"
                disabled={busy || saveState === "saved"}
                type="button"
                onClick={() => {
                  if (requiresEditReason) {
                    setError("");
                    setAskingEditReason(true);
                  } else {
                    void flush().catch(() => undefined);
                  }
                }}
              >
                {requiresEditReason ? "Lưu chỉnh sửa" : "Lưu nháp"}
              </Button>
              {!admin && (
                <Button
                  disabled={busy || !hasTitle}
                  onClick={() => void action("submit")}
                >
                  Gửi duyệt
                </Button>
              )}
              {admin &&
                post.status !== "PENDING_REVIEW" &&
                (post.canPublish || hasSaved) && (
                  <Button
                    disabled={actionDisabled || !hasTitle}
                    onClick={() => void action("publish")}
                  >
                    {post.isPublic ? "Xuất bản bản mới" : "Xuất bản"}
                  </Button>
                )}
            </>
          )}
          {post.status === "PENDING_REVIEW" && admin && (
            <>
              <Button
                variant="outline"
                disabled={actionDisabled}
                onClick={() => setRejecting(true)}
              >
                Yêu cầu chỉnh sửa
              </Button>
              <Button
                disabled={actionDisabled}
                onClick={() => void action("publish")}
              >
                Duyệt và xuất bản
              </Button>
            </>
          )}
          {post.status === "PUBLISHED" && (
            <Button disabled={busy} onClick={() => void action("draft")}>
              <Pencil className="size-4" aria-hidden />
              Tạo bản sửa
            </Button>
          )}
          {post.status === "ARCHIVED" && (
            <Button disabled={busy} onClick={() => void action("restore")}>
              Khôi phục
            </Button>
          )}
        </div>
      </header>
      {askingEditReason && (
        <AdminEditReasonDialog
          author={post.author.name}
          saving={busy}
          error={error}
          onClose={() => {
            setAskingEditReason(false);
            setError("");
          }}
          onSave={(editReason) => void saveAdminEdit(editReason)}
        />
      )}
      {!askingEditReason && (error || saveError) && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {error || saveError}
        </p>
      )}
      {blocker.state === "blocked" &&
        (requiresEditReason || saveState === "error") && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm">
            <span>
              {requiresEditReason
                ? "Bản sửa có thay đổi chưa lưu."
                : "Bản nháp chưa lưu được."}
            </span>
            <Button variant="outline" size="sm" onClick={() => blocker.reset()}>
              Ở lại
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => blocker.proceed()}
            >
              Rời đi và bỏ thay đổi
            </Button>
          </div>
        )}
      {post.rejectionReason && (
        <div
          role="status"
          className="rounded-lg border border-destructive/25 bg-destructive/5 p-4 text-sm"
        >
          <p className="font-semibold">Phản hồi kiểm duyệt</p>
          <p className="mt-1 whitespace-pre-wrap">{post.rejectionReason}</p>
        </div>
      )}
      {rejecting && (
        <section className="grid gap-2 rounded-xl border bg-card p-4">
          <label className="grid gap-2 text-sm font-medium">
            Lý do từ chối
            <textarea
              autoFocus
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={1000}
              className="min-h-24 rounded-md border bg-background p-2"
            />
          </label>
          <div className="flex gap-2">
            <Button
              variant="destructive"
              disabled={busy || !reason.trim()}
              onClick={() => void action("reject")}
            >
              Xác nhận
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => setRejecting(false)}
            >
              Hủy
            </Button>
          </div>
        </section>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <main className="min-w-0">
          {editable ? (
            <fieldset
              disabled={busy}
              className={preview ? "hidden" : "grid min-w-0 gap-4"}
            >
              <div className="grid gap-4 rounded-2xl border bg-card p-5 sm:p-7">
                <label className="grid gap-1.5 text-sm font-semibold">
                  Tiêu đề bài viết
                  <textarea
                    autoFocus={!post.title}
                    rows={1}
                    value={document.title}
                    maxLength={200}
                    onChange={(event) =>
                      patch({
                        title: event.target.value.replace(/\r?\n/g, " "),
                      })
                    }
                    placeholder="Nhập tiêu đề bài viết"
                    className="blog-display field-sizing-content min-h-12 w-full resize-none rounded-lg border bg-background/60 px-3 py-2 text-2xl leading-tight outline-none placeholder:text-muted-foreground/65 focus:border-ring focus:ring-2 focus:ring-ring/25 sm:text-3xl"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-semibold">
                  Mô tả ngắn
                  <textarea
                    value={document.excerpt}
                    onChange={(event) => patch({ excerpt: event.target.value })}
                    maxLength={400}
                    placeholder="Viết vài dòng giới thiệu để người đọc biết bài viết nói về gì"
                    className="min-h-20 w-full rounded-lg border bg-background/60 p-3 text-sm font-normal leading-relaxed outline-none focus:border-ring focus:ring-2 focus:ring-ring/25"
                  />
                </label>
              </div>
              <BlogEditor
                initial={initial.content}
                onChange={(content) => patch({ content })}
                upload={api.upload}
                disabled={busy}
              />
            </fieldset>
          ) : null}
          {(!editable || preview) && (
            <article className="rounded-xl border bg-card p-5 sm:p-8">
              {cover && (
                <img
                  src={cover}
                  alt=""
                  className="mb-5 aspect-[16/8] w-full rounded-xl object-cover"
                />
              )}
              <div className="mx-auto max-w-3xl">
                <h1 className="blog-display text-4xl font-semibold">
                  {document.title || "Bài chưa đặt tên"}
                </h1>
                {document.excerpt && (
                  <p className="mt-3 text-lg text-muted-foreground">
                    {document.excerpt}
                  </p>
                )}
                <p className="mb-5 mt-3 text-sm text-muted-foreground">
                  {post.author.name}
                </p>
                <BlogArticleContent content={document.content} />
              </div>
            </article>
          )}
        </main>
        <aside className="grid gap-4">
          <AdminEditHistory edits={adminEdits} />
          {editable && (
            <fieldset disabled={busy} className="min-w-0">
              <BlogPostSettings
                api={api}
                value={document}
                patch={patch}
                terms={terms}
                initialCourses={post.relatedCourses}
              />
            </fieldset>
          )}
          <section className="grid gap-3 rounded-xl border bg-card p-4">
            <h2 className="flex items-center gap-2 font-semibold">
              <History className="size-4" />
              Lịch sử phiên bản
            </h2>
            <ul className="grid max-h-80 gap-3 overflow-auto">
              {post.revisions.map((revision) => (
                <li key={revision.id} className="text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span>Bản {revision.revision}</span>
                    <BlogStatus status={revision.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {blogDate(revision.updatedAt)}
                  </p>
                  {revision.rejectionReason && (
                    <p className="mt-1 break-words text-xs text-muted-foreground">
                      {revision.rejectionReason}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <section className="grid gap-2 rounded-xl border bg-card p-4">
            <h2 className="font-semibold">Quản lý bài viết</h2>
            {post.isPublic && admin && (
              <Button
                disabled={actionDisabled}
                variant="outline"
                onClick={() =>
                  void action(post.featured ? "unfeature" : "feature")
                }
              >
                <Star className="size-4" />
                {post.featured ? "Bỏ nổi bật" : "Đặt nổi bật"}
              </Button>
            )}
            {post.status !== "ARCHIVED" && post.status !== "PENDING_REVIEW" && (
              <Button
                disabled={actionDisabled}
                variant="outline"
                onClick={() => void action("archive")}
              >
                Lưu trữ
              </Button>
            )}
            {(isDeletableBlogDraft(post) ||
              (post.status !== "DRAFT" &&
                (admin || (!post.isPublic && post.status === "REJECTED")))) && (
              <BlogDeleteDialog
                api={api}
                id={post.id}
                title={document.title.trim() || "Bài chưa đặt tên"}
                draft={isDeletableBlogDraft(post)}
                disabled={actionDisabled}
                onDeleted={() => {
                  deleted.current = true;
                  navigate("/blog", { replace: true });
                }}
              />
            )}
          </section>
        </aside>
      </div>
    </section>
  );
}

export function BlogStudioEditor({
  api,
  admin,
  publicUrl,
  userId,
}: {
  api: BlogApi;
  admin: boolean;
  publicUrl: string;
  userId?: number;
}) {
  const { id = "" } = useParams();
  const post = useQuery({
    queryKey: ["blog", "work", id, admin, userId],
    queryFn: () => api.work(id),
    enabled: !!id && (admin || userId != null),
    refetchOnWindowFocus: false,
  });
  const terms = useQuery({ queryKey: ["blog", "terms"], queryFn: api.terms });
  if (post.isPending || terms.isPending)
    return (
      <div className="p-6">
        <BlogSkeleton />
      </div>
    );
  if (post.isError || terms.isError)
    return (
      <div className="p-6">
        <BlogState
          title="Không tải được trình soạn thảo"
          detail={blogError(post.error ?? terms.error)}
          retry={() => void Promise.all([post.refetch(), terms.refetch()])}
        >
          <Link to="/blog" className="text-sm underline">
            Quay lại danh sách
          </Link>
        </BlogState>
      </div>
    );
  return (
    <BlogWorkEditor
      key={post.data.id + ":" + post.data.revisionId + ":" + post.data.version}
      post={post.data}
      terms={terms.data}
      api={api}
      admin={admin}
      reload={post.refetch}
      publicUrl={publicUrl}
    />
  );
}
