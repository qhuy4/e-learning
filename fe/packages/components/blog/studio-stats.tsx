import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Archive,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  Clock,
  Eye,
  FileText,
  Loader2,
  Newspaper,
  PencilLine,
} from "lucide-react";
import { Link } from "react-router";
import { Input } from "../ui/input";
import { BlogActivityChart, formatBlogDate } from "./studio-activity-chart";
import { BlogButton, BlogSelect } from "./studio-controls";
import { BlogSkeleton, BlogState } from "./ui";
import {
  blogError,
  statusLabels,
  type BlogApi,
  type BlogStats,
  type BlogStatsFilter,
  type Status,
} from "./model";

const ranges = [
  { value: "7d", label: "7 ngày gần đây" },
  { value: "30d", label: "30 ngày gần đây" },
  { value: "3m", label: "3 tháng gần đây" },
  { value: "6m", label: "6 tháng gần đây" },
  { value: "ytd", label: "Năm nay" },
  { value: "custom", label: "Khoảng thời gian tùy chọn" },
] as const;

const statusIcons = {
  DRAFT: FileText,
  PENDING_REVIEW: Clock,
  REJECTED: PencilLine,
  PUBLISHED: CircleCheck,
  ARCHIVED: Archive,
} satisfies Record<Status, typeof Newspaper>;

const numbers = new Intl.NumberFormat("vi-VN");
const formatViews = (value: string) => numbers.format(BigInt(value));

function BlogStatusCards({
  posts,
  statuses,
}: Pick<BlogStats, "posts" | "statuses">) {
  const metrics = [
    { label: "Tổng bài viết", total: posts, Icon: Newspaper },
    ...statuses.map(({ status, total }) => ({
      label: statusLabels[status],
      total,
      Icon: statusIcons[status],
    })),
  ];
  return (
    <section aria-labelledby="blog-current-status" className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="blog-current-status" className="text-lg font-bold">
          Tình trạng bài viết
        </h2>
        <p className="text-xs text-muted-foreground">
          Số liệu hiện tại, độc lập với khoảng thời gian.
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {metrics.map(({ label, total, Icon }) => (
          <div
            key={label}
            className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3.5"
          >
            <span className="blog-studio-icon grid size-8 shrink-0 place-items-center rounded-lg">
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <dt className="text-xs font-medium text-muted-foreground">
                {label}
              </dt>
              <dd className="mt-0.5 text-xl leading-tight font-bold tabular-nums">
                {numbers.format(total)}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}

function BlogViewStats({
  views,
  topPosts,
}: Pick<BlogStats, "views" | "topPosts">) {
  return (
    <div className="grid min-w-0 content-start gap-4">
      <section className="flex items-start gap-3 rounded-2xl border bg-card p-4 sm:p-5">
        <span className="blog-studio-icon grid size-10 shrink-0 place-items-center rounded-xl">
          <Eye className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-muted-foreground">
            Tổng lượt xem trong kỳ
          </h3>
          <p className="mt-0.5 text-2xl font-bold tabular-nums [overflow-wrap:anywhere]">
            {formatViews(views)}
          </p>
        </div>
      </section>
      <section
        className="min-w-0 rounded-2xl border bg-card"
        aria-labelledby="blog-top-posts"
      >
        <h3
          id="blog-top-posts"
          className="border-b p-4 text-base font-bold sm:px-5"
        >
          Top 5 bài viết nhiều lượt xem
        </h3>
        {topPosts.length ? (
          <ol className="divide-y">
            {topPosts.map(({ id, title, views: postViews }, index) => (
              <li key={id}>
                <Link
                  to={`/blog/${id}`}
                  className="flex min-w-0 items-center gap-2.5 px-4 py-3 text-sm transition-colors hover:bg-muted/45 sm:px-5"
                >
                  <span
                    aria-hidden
                    className="grid size-6 shrink-0 place-items-center rounded-md bg-muted text-xs font-semibold text-muted-foreground tabular-nums"
                  >
                    {index + 1}
                  </span>
                  <span className="line-clamp-2 min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">
                    {title || "Bài chưa đặt tên"}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {formatViews(postViews)} lượt
                  </span>
                  <ChevronRight
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            Chưa có bài viết phát sinh lượt xem trong kỳ.
          </p>
        )}
      </section>
    </div>
  );
}

export default function BlogStudioStats({
  api,
  scope,
}: {
  api: BlogApi;
  scope: number | "admin";
}) {
  const [filter, setFilter] = useState<BlogStatsFilter>({ range: "30d" });
  const [customOpen, setCustomOpen] = useState(false);
  const [draft, setDraft] = useState({ from: "", to: "" });
  const report = useQuery({
    queryKey: ["blog", "stats", scope, filter],
    queryFn: ({ signal }) => api.stats(filter, signal),
    placeholderData: keepPreviousData,
  });
  const data = report.data;
  const today = data?.period.today;
  const validDates =
    !!draft.from &&
    !!draft.to &&
    draft.from <= draft.to &&
    (!today || draft.to <= today);

  function chooseRange(value: string) {
    const range = ranges.find((option) => option.value === value)?.value;
    if (!range) return;
    if (range === "custom") {
      setDraft(
        filter.range === "custom"
          ? { from: filter.from, to: filter.to }
          : {
              from: data?.period.from ?? "",
              to: data?.period.to ?? "",
            },
      );
      setCustomOpen(true);
    } else {
      setFilter({ range });
      setCustomOpen(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-6">
      {data && <BlogStatusCards posts={data.posts} statuses={data.statuses} />}
      <section
        aria-labelledby="blog-period-performance"
        className="grid min-w-0 gap-4"
      >
        <div className="grid gap-3 rounded-xl border bg-card p-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="blog-period-performance" className="text-lg font-bold">
                Hiệu suất trong kỳ
              </h2>
              {data && (
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                  <CalendarDays className="size-3.5" aria-hidden />
                  {formatBlogDate(data.period.from)} –{" "}
                  {formatBlogDate(data.period.to)}
                  {report.isFetching && (
                    <Loader2
                      className="size-3.5 animate-spin"
                      aria-label="Đang cập nhật"
                    />
                  )}
                </p>
              )}
            </div>
            <BlogSelect
              label="Khoảng thời gian thống kê Blog"
              value={customOpen ? "custom" : filter.range}
              onChange={chooseRange}
              options={[...ranges]}
              className="w-full sm:w-52"
            />
          </div>
          {customOpen && (
            <form
              className="flex flex-wrap items-end gap-3 border-t pt-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (validDates)
                  setFilter({
                    range: "custom",
                    from: draft.from,
                    to: draft.to,
                  });
              }}
            >
              <label className="grid min-w-0 flex-1 gap-1.5 text-xs font-medium sm:flex-none">
                Từ ngày
                <Input
                  type="date"
                  required
                  max={draft.to || today}
                  value={draft.from}
                  onChange={(event) =>
                    setDraft({ ...draft, from: event.target.value })
                  }
                  className="dark:[color-scheme:dark]"
                />
              </label>
              <label className="grid min-w-0 flex-1 gap-1.5 text-xs font-medium sm:flex-none">
                Đến ngày
                <Input
                  type="date"
                  required
                  min={draft.from || undefined}
                  max={today}
                  value={draft.to}
                  onChange={(event) =>
                    setDraft({ ...draft, to: event.target.value })
                  }
                  className="dark:[color-scheme:dark]"
                />
              </label>
              <BlogButton type="submit" disabled={!validDates}>
                Áp dụng
              </BlogButton>
            </form>
          )}
        </div>
        {report.isError ? (
          <BlogState
            title="Không tải được thống kê"
            detail={blogError(report.error)}
            retry={() => void report.refetch()}
          />
        ) : data ? (
          <div
            className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.75fr)_minmax(18rem,1fr)]"
            aria-busy={report.isFetching}
          >
            <BlogActivityChart
              activity={data.activity}
              granularity={data.period.granularity}
            />
            <BlogViewStats views={data.views} topPosts={data.topPosts} />
          </div>
        ) : (
          <BlogSkeleton count={2} />
        )}
        {data && (
          <p className="text-xs text-muted-foreground">
            Mốc tạo và xuất bản theo giờ Việt Nam. Lượt xem dùng ngày ghi nhận
            theo UTC.
          </p>
        )}
      </section>
    </div>
  );
}
