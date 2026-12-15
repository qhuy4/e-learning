import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Loader2,
  MessageSquareText,
  ShoppingBag,
  Star,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@fe/components/ui/button";
import { Skeleton } from "@fe/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@fe/components/ui/select";
import { adminApi } from "@/shared/lib/axios";
import { isAxiosError } from "axios";
import {
  StatisticsRangeFilter,
  recentDates,
  type StatisticsRange,
} from "@/components/common/statistics-range";

interface CourseStatisticsData {
  studentCount: number;
  newStudentsInPeriod?: number;
  completed: number;
  completionRate: number;
  revenue: number;
  purchases: number;
  averageRating: number | null;
  ratingCount: number;
  distribution: { rating: number; count: number }[];
  reviews: {
    items: {
      id: string;
      rating: number;
      comment: string | null;
      studentName: string | null;
      createdAt: string | null;
      status: number | null;
    }[];
    total: number;
    page: number;
    limit: number;
  };
}

const integer = new Intl.NumberFormat("vi-VN");
const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const currency = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});
const calendar = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" });

function RatingSummary({ stats }: { stats: CourseStatisticsData }) {
  return (
    <section
      aria-labelledby="course-rating-heading"
      className="rounded-xl border bg-card p-5"
    >
      <h3 id="course-rating-heading" className="font-semibold">
        Phân bố số sao
      </h3>
      <div className="my-4 flex items-center gap-3 rounded-lg bg-[var(--blog-action-soft)] px-3 py-2.5 text-[var(--blog-action-text)]">
        <Star className="size-5 fill-current" aria-hidden />
        <div>
          <p className="text-xl font-bold tabular-nums">
            {stats.averageRating === null
              ? "—"
              : decimal.format(stats.averageRating) + "/5"}
          </p>
          <p className="text-xs">
            {integer.format(stats.ratingCount)} đánh giá trong kỳ
          </p>
        </div>
      </div>
      <div className="space-y-3">
        {stats.distribution.map(({ rating, count }) => {
          const percent = stats.ratingCount
            ? (count * 100) / stats.ratingCount
            : 0;
          return (
            <div
              key={rating}
              className="flex items-center gap-2 text-xs tabular-nums"
            >
              <span className="w-9 shrink-0">{rating} sao</span>
              <div
                aria-hidden
                className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-[var(--blog-action)] transition-[width]"
                  style={{ width: percent + "%" }}
                />
              </div>
              <span className="min-w-7 text-right font-medium">
                {integer.format(count)}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function CourseStatistics({ courseId }: { courseId: string }) {
  const [range, setRange] = useState<StatisticsRange>(() => recentDates(30));
  const [stars, setStars] = useState("all");
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["courses", "statistics", courseId, { ...range, stars, page }],
    placeholderData: keepPreviousData,
    retry: (attempt, error) =>
      !(isAxiosError(error) && error.response && error.response.status < 500) &&
      attempt < 1,
    queryFn: async ({ signal }) => {
      const response = await adminApi.get<{ data: CourseStatisticsData }>(
        "/courses/" + courseId + "/statistics",
        {
          params: {
            ...range,
            stars: stars === "all" ? undefined : stars,
            page,
          },
          signal,
        },
      );
      return response.data.data;
    },
  });
  const stats = query.data;
  const errorStatus = isAxiosError(query.error)
    ? query.error.response?.status
    : undefined;
  const errorMessage =
    errorStatus === 404
      ? "Không tìm thấy khóa học hoặc API thống kê."
      : errorStatus === 401 || errorStatus === 403
        ? "Phiên đăng nhập không có quyền xem thống kê."
        : "Không tải được thống kê khóa học.";
  const metrics = stats && [
    {
      label: "Tổng học viên",
      value: integer.format(stats.studentCount),
      caption: range.from && range.to && stats.newStudentsInPeriod !== undefined
          ? integer.format(stats.newStudentsInPeriod) + " ghi danh mới trong kỳ"
          : "Đang học và đã hoàn thành",
      Icon: Users,
    },
    {
      label: "Doanh thu",
      value: currency.format(stats.revenue),
      caption: "Đã thanh toán, sau giảm giá",
      Icon: Wallet,
    },
    {
      label: "Lượt mua",
      value: integer.format(stats.purchases),
      caption: "Đơn đã trả tiền có giá trị dương",
      Icon: ShoppingBag,
    },
    {
      label: "Tỷ lệ hoàn thành",
      value: decimal.format(stats.completionRate) + "%",
      caption: integer.format(stats.completed) + " học viên hoàn thành",
      Icon: CircleCheck,
    },
    {
      label: "Điểm trung bình",
      value:
        stats.averageRating === null
          ? "—"
          : decimal.format(stats.averageRating) + "/5",
      caption: integer.format(stats.ratingCount) + " đánh giá công khai trong kỳ",
      Icon: Star,
    },
  ];
  const pages = stats
    ? Math.max(1, Math.ceil(stats.reviews.total / stats.reviews.limit))
    : 1;

  const applyRange = (next: StatisticsRange) => {
    setRange(next);
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <StatisticsRangeFilter range={range} onChange={applyRange} />
      <p className="text-xs text-muted-foreground">
        Tổng học viên và tỷ lệ hoàn thành tính toàn thời gian.
        Lượt ghi danh mới, doanh thu, lượt mua và đánh giá tính theo kỳ đã chọn.
      </p>

      {query.isPending && (
        <div
          aria-busy="true"
          aria-label="Đang tải thống kê"
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5"
        >
          {[1, 2, 3, 4, 5].map((item) => (
            <Skeleton key={item} className="h-[110px] rounded-xl" />
          ))}
        </div>
      )}
      {query.isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 text-sm"
        >
          <span>{errorMessage}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
          >
            Thử lại
          </Button>
        </div>
      )}
      {stats && metrics && (
        <div className="space-y-5" aria-busy={query.isFetching}>
          <dl
            aria-label="Số liệu tổng quan"
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5"
          >
            {metrics.map(({ label, value, caption, Icon }) => (
              <div
                key={label}
                className="flex min-w-0 items-start gap-3 rounded-xl border bg-card p-4"
              >
                <span className="blog-studio-icon grid size-9 shrink-0 place-items-center rounded-lg">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="mt-1 break-words text-xl font-bold leading-tight tabular-nums">
                    {value}
                  </dd>
                  <dd className="mt-1 text-xs text-muted-foreground">
                    {caption}
                  </dd>
                </div>
              </div>
            ))}
          </dl>

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(13rem,17rem)_minmax(0,1fr)]">
            <RatingSummary stats={stats} />
            <section
              className="min-w-0 rounded-xl border bg-card"
              aria-labelledby="course-reviews-heading"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:px-5">
                <div>
                  <h3 id="course-reviews-heading" className="font-semibold">
                    Đánh giá chi tiết
                  </h3>
                  <p
                    className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground"
                    aria-live="polite"
                  >
                    {query.isFetching && (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    )}
                    {query.isFetching
                      ? "Đang cập nhật…"
                      : integer.format(stats.reviews.total) + " đánh giá"}
                  </p>
                </div>
                <Select
                  value={stars}
                  onValueChange={(value) => {
                    setStars(value);
                    setPage(1);
                  }}
                >
                  <SelectTrigger
                    aria-label="Lọc đánh giá theo số sao"
                    className="blog-studio-select h-9 min-w-36"
                  >
                    <Star
                      className="size-4 text-[var(--blog-action-text)]"
                      aria-hidden
                    />
                    <SelectValue>
                      {stars === "all" ? "Tất cả số sao" : stars + " sao"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent align="end" alignItemWithTrigger={false}>
                    <SelectItem value="all">Tất cả số sao</SelectItem>
                    {[5, 4, 3, 2, 1].map((rating) => (
                      <SelectItem key={rating} value={String(rating)}>
                        {rating} sao
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {stats.reviews.items.length ? (
                <ul className="divide-y">
                  {stats.reviews.items.map((review) => (
                    <li
                      key={review.id}
                      className="space-y-2 p-4 text-sm sm:px-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                        <div>
                          <p className="font-medium">
                            {review.studentName || "Học viên"}
                          </p>
                          {review.createdAt && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {calendar.format(new Date(review.createdAt))}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {review.status !== null && review.status !== 1 && (
                            <span className="text-xs text-muted-foreground">
                              Đã ẩn
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--blog-action-soft)] px-2 py-1 text-xs font-semibold text-[var(--blog-action-text)]">
                            <Star
                              className="size-3.5 fill-current"
                              aria-hidden
                            />{" "}
                            {review.rating}/5
                          </span>
                        </div>
                      </div>
                      <p className="whitespace-pre-wrap break-words text-muted-foreground">
                        {review.comment || "Không có nội dung đánh giá."}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="grid justify-items-center gap-2 p-8 text-center text-sm text-muted-foreground">
                  <MessageSquareText
                    className="size-6 text-[var(--blog-action-text)]"
                    aria-hidden
                  />
                  <p>Chưa có đánh giá phù hợp.</p>
                </div>
              )}
              {pages > 1 && (
                <div className="flex flex-wrap items-center justify-end gap-2 border-t p-3 text-sm sm:px-5">
                  <Button
                    aria-label="Trang trước"
                    variant="outline"
                    size="icon-sm"
                    disabled={page <= 1 || query.isFetching}
                    onClick={() => setPage(page - 1)}
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <span className="min-w-14 text-center tabular-nums text-muted-foreground">
                    {page} / {pages}
                  </span>
                  <Button
                    aria-label="Trang sau"
                    variant="outline"
                    size="icon-sm"
                    disabled={page >= pages || query.isFetching}
                    onClick={() => setPage(page + 1)}
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
