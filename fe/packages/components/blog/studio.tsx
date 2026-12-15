import { lazy, Suspense, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpenText,
  Bell,
  ChartNoAxesColumn,
  CirclePlus,
  FileCheck,
  Newspaper,
  Tag,
} from "lucide-react";
import { Input } from "../ui/input";
import {
  blogError,
  statusLabels,
  type BlogApi,
  type InboxNote,
  type Status,
  type StudioPost,
} from "./model";
import { BlogPagination, BlogSkeleton, BlogState } from "./ui";
import { BlogPostList } from "./studio-post-list";
import { BlogTaxonomy } from "./studio-taxonomy";
import { BlogButton as Button, BlogSelect } from "./studio-controls";
import { BlogInbox } from "./studio-inbox";

const statusOptions = [
  { value: "all", label: "Tất cả trạng thái" },
  ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
];

const BlogStudioStats = lazy(() => import("./studio-stats"));

export function BlogStudio({
  api,
  admin,
  userId,
}: {
  api: BlogApi;
  admin: boolean;
  userId?: number;
}) {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "posts";
  const status = params.get("status") ?? "";
  const search = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const openPosts = tab !== "terms" && tab !== "stats" && tab !== "inbox";
  const reviewing = admin && openPosts && status === "PENDING_REVIEW";
  const statsScope = admin ? "admin" : userId;
  const [keyword, setKeyword] = useState(search);

  const listing = useQuery({
    queryKey: ["blog", "studio", admin, userId, { status, search, page }],
    enabled: openPosts,
    queryFn: () =>
      api.list<StudioPost>(true, {
        page,
        status: status || undefined,
        q: search || undefined,
      }),
  });
  const pending = useQuery({
    queryKey: ["blog", "studio", "pending-count"],
    queryFn: async () =>
      (await api.list<StudioPost>(true, { status: "PENDING_REVIEW", limit: 1 }))
        .total,
    enabled: admin && (!reviewing || !!search),
  });
  const terms = useQuery({
    queryKey: ["blog", "terms", "admin"],
    queryFn: api.adminTerms,
    enabled: admin && tab === "terms",
  });
  const inbox = useQuery({
    queryKey: ["blog", "inbox", userId],
    queryFn: api.inbox,
    enabled: !admin && userId != null,
    refetchInterval: 45_000,
  });
  const unread = inbox.data?.filter((note) => !note.isRead).length ?? 0;
  const pendingCount =
    (reviewing && !search ? listing.data?.total : pending.data) ?? 0;
  const readNotice = useMutation({
    mutationFn: api.readNotice,
    onSuccess: (_, id) =>
      cache.setQueryData<InboxNote[]>(["blog", "inbox", userId], (notes) =>
        notes?.map((note) =>
          note.id === id ? { ...note, isRead: true } : note,
        ),
      ),
  });
  const create = useMutation({
    mutationFn: api.create,
    onSuccess: ({ id }) => {
      void cache.invalidateQueries({ queryKey: ["blog", "studio"] });
      void cache.invalidateQueries({ queryKey: ["blog", "stats"] });
      navigate("/blog/" + id);
    },
  });

  function filter(changes: Record<string, string>) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      Object.entries(changes).forEach(([key, value]) =>
        value ? next.set(key, value) : next.delete(key),
      );
      if (!("page" in changes)) next.delete("page");
      return next;
    });
  }

  const tabs = [
    {
      label: "Bài viết",
      icon: Newspaper,
      active: openPosts && !reviewing,
      tab: "",
      status: "",
    },
    ...(admin
      ? [
          {
            label: "Kiểm duyệt",
            icon: FileCheck,
            active: reviewing,
            tab: "",
            status: "PENDING_REVIEW",
            count: pendingCount,
          },
          {
            label: "Danh mục và thẻ",
            icon: Tag,
            active: tab === "terms",
            tab: "terms",
            status: "",
          },
        ]
      : [
          {
            label: "Thông báo bài viết",
            icon: Bell,
            active: tab === "inbox",
            tab: "inbox",
            status: "",
            count: unread,
          },
        ]),
    {
      label: "Thống kê",
      icon: ChartNoAxesColumn,
      active: tab === "stats",
      tab: "stats",
      status: "",
    },
  ];

  return (
    <section className="blog-studio mx-auto grid w-full min-w-0 max-w-7xl gap-6 p-4 sm:p-7">
      <header className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border bg-gradient-to-br from-card via-card to-primary/10 px-5 py-6 sm:px-7">
        <div className="flex items-center gap-3">
          <span className="blog-studio-icon grid size-12 shrink-0 place-items-center rounded-xl">
            <BookOpenText className="size-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {admin ? "Quản lý bài viết" : "Bài viết của tôi"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {admin
                ? "Bài viết, kiểm duyệt và thống kê nội dung."
                : "Soạn bài và theo dõi kết quả kiểm duyệt."}
            </p>
          </div>
        </div>
        <Button disabled={create.isPending} onClick={() => create.mutate()}>
          <CirclePlus className="size-4" />
          {create.isPending ? "Đang mở trình soạn thảo…" : "Tạo bài viết"}
        </Button>
      </header>
      {create.isError && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive"
        >
          {blogError(create.error)}
        </p>
      )}
      <nav
        className="-mt-2 flex min-w-0 gap-1 overflow-x-auto border-b px-1 pt-1 pb-1 [scrollbar-width:thin] sm:gap-2"
        aria-label="Quản lý bài viết"
      >
        {tabs.map(({ label, icon: Icon, active, count, tab, status }) => (
          <Button
            key={label}
            variant="ghost"
            className="blog-studio-tab relative h-9 gap-2 rounded-none px-3.5"
            aria-current={active ? "page" : undefined}
            onClick={() => filter({ tab, status })}
          >
            <Icon className="size-4" aria-hidden />
            {label}
            {!!count && (
              <span className="blog-studio-count inline-grid min-h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold tabular-nums">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </Button>
        ))}
      </nav>
      {openPosts && (
        <>
          <form
            className="flex flex-wrap gap-2 rounded-xl border bg-card p-3"
            onSubmit={(event) => {
              event.preventDefault();
              filter({ q: keyword.trim() });
            }}
          >
            <Input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              aria-label="Tìm bài viết"
              placeholder="Tìm theo tiêu đề hoặc nội dung"
              className="max-w-sm min-w-40 flex-1"
            />
            <Button variant="outline" type="submit">
              Tìm
            </Button>
            <BlogSelect
              label="Trạng thái bài viết"
              value={
                statusOptions.some((option) => option.value === status)
                  ? status
                  : "all"
              }
              onChange={(value) =>
                filter({ status: value === "all" ? "" : value })
              }
              options={statusOptions}
              className="min-w-40"
            />
          </form>
          {listing.isPending ? (
            <BlogSkeleton />
          ) : listing.isError ? (
            <BlogState
              title="Không tải được bài viết"
              detail={blogError(listing.error)}
              retry={() => void listing.refetch()}
            />
          ) : !listing.data?.items.length ? (
            <BlogState
              title="Chưa có bài viết phù hợp"
              detail={
                status === "PENDING_REVIEW"
                  ? "Bài giảng viên gửi duyệt sẽ xuất hiện ở đây."
                  : "Tạo một bản nháp hoặc thay đổi bộ lọc."
              }
            />
          ) : (
            <BlogPostList
              posts={listing.data.items}
              admin={admin}
              api={api}
              onDeleted={() => {
                if (page > 1 && listing.data.items.length === 1) {
                  filter({ page: String(page - 1) });
                }
              }}
            />
          )}
          {listing.data && (
            <BlogPagination
              {...listing.data}
              onPage={(next) => filter({ page: String(next) })}
            />
          )}
        </>
      )}
      {tab === "terms" &&
        admin &&
        (terms.isPending ? (
          <BlogSkeleton />
        ) : terms.isError ? (
          <BlogState
            title="Không tải được phân loại"
            retry={() => void terms.refetch()}
          />
        ) : (
          <BlogTaxonomy api={api} terms={terms.data} />
        ))}
      {tab === "stats" && statsScope != null && (
        <Suspense fallback={<BlogSkeleton />}>
          <BlogStudioStats key={statsScope} api={api} scope={statsScope} />
        </Suspense>
      )}
      {tab === "inbox" &&
        !admin &&
        (inbox.isPending ? (
          <BlogSkeleton />
        ) : inbox.isError ? (
          <BlogState
            title="Không tải được thông báo"
            retry={() => void inbox.refetch()}
          />
        ) : !inbox.data?.length ? (
          <BlogState
            title="Chưa có thông báo bài viết"
            detail="Kết quả duyệt và thông báo chỉnh sửa từ quản trị viên sẽ xuất hiện tại đây."
          />
        ) : (
          <BlogInbox notes={inbox.data} onRead={readNotice.mutate} />
        ))}
    </section>
  );
}
