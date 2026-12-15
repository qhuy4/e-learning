import { useNavigate, useSearchParams } from "react-router-dom";
import { DataTable } from "@/components/common/data-table/data-table";
import { useListPage } from "@/components/common/page/use-list-page";
import { useAdminCourses } from "@/features/courses/hooks/use-admin-course";
import { createCourseColumns } from "@/features/courses/components/course-columns";
import { BookOpenCheck, ShieldAlert, Star } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@fe/components/ui/select";
import {
  CourseStatus,
  type CourseRatingFilter,
} from "@/features/courses/types/admin-course";
import { Button } from "@fe/components/ui/button";
import { CourseSortSelect } from "@fe/components/common/CourseSortSelect";

const courseViews = [
  { id: "pending", label: "Chờ duyệt", status: CourseStatus.PENDING_REVIEW },
  { id: "approved", label: "Đã duyệt", status: CourseStatus.APPROVED },
  { id: "rejected", label: "Bị từ chối", status: CourseStatus.REJECTED },
  { id: "published", label: "Đã xuất bản", status: CourseStatus.PUBLISHED },
  { id: "suspended", label: "Đã đình chỉ", status: CourseStatus.SUSPENDED },
  { id: "all", label: "Tất cả", status: undefined },
];

const generalSort = [
  { value: "createdAt:desc", label: "Mới tạo nhất" },
  { value: "createdAt:asc", label: "Cũ nhất" },
  { value: "updatedAt:desc", label: "Mới cập nhật" },
  { value: "averageRating:asc", label: "Điểm đánh giá tăng dần" },
  { value: "averageRating:desc", label: "Điểm đánh giá giảm dần" },
  { value: "title:asc", label: "Tên A–Z" },
  { value: "title:desc", label: "Tên Z–A" },
  { value: "price:asc", label: "Giá thấp đến cao" },
  { value: "price:desc", label: "Giá cao đến thấp" },
  { value: "level:asc", label: "Trình độ tăng dần" },
  { value: "level:desc", label: "Trình độ giảm dần" },
  { value: "status:asc", label: "Trạng thái tăng dần" },
  { value: "status:desc", label: "Trạng thái giảm dần" },
];

const ratingOptions = [
  { value: "all", label: "Tất cả điểm đánh giá" },
  { value: "below-4", label: "Dưới 4 sao" },
  { value: "below-3", label: "Dưới 3 sao" },
  { value: "below-2", label: "Dưới 2 sao" },
  { value: "unrated", label: "Chưa có đánh giá" },
  { value: "low", label: "Dưới 4 sao, từ 5 lượt đánh giá" },
] as const;

const count = new Intl.NumberFormat("vi-VN");

export default function CourseListPage() {
  const [params, setParams] = useSearchParams();
  const activeView =
    courseViews.find(({ id }) => id === params.get("view")) ?? courseViews[0];

  const rating =
    ratingOptions.find(({ value }) => value === params.get("rating"))?.value ??
    "all";

  return (
    <CourseList
      key={activeView.id}
      activeView={activeView}
      rating={rating}
      onViewChange={(view, nextRating = "all") => {
        const next = new URLSearchParams();
        if (view !== "pending") next.set("view", view);
        if (nextRating !== "all") next.set("rating", nextRating);
        setParams(next);
      }}
    />
  );
}

function CourseList({
  activeView,
  rating,
  onViewChange,
}: {
  activeView: (typeof courseViews)[number];
  rating: CourseRatingFilter | "all";
  onViewChange: (view: string, rating?: CourseRatingFilter | "all") => void;
}) {
  const navigate = useNavigate();
  const pending = activeView.status === CourseStatus.PENDING_REVIEW;
  const {
    page,
    limit,
    search,
    debouncedSearch,
    sortBy,
    sortOrder,
    setPage,
    setLimit,
    setSearch,
    handleSortChange,
  } = useListPage({
    sortBy: pending ? "submittedAt" : "createdAt",
    sortOrder: "desc",
  });

  const { data, isLoading, isError, refetch, isFetching } = useAdminCourses(
    page,
    limit,
    debouncedSearch || undefined,
    sortBy,
    sortOrder,
    activeView.status,
    rating === "all" ? undefined : rating,
  );

  const stats = data?.stats;
  const summaries = [
    {
      key: "published",
      label: "Đang xuất bản",
      value: stats?.published,
      Icon: BookOpenCheck,
      style:
        "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
      selected: activeView.id === "published" && rating === "all",
      activate: () => {
        setPage(1);
        onViewChange("published");
      },
    },
    {
      key: "low",
      label: "Đánh giá thấp",
      value: stats?.lowRated,
      Icon: Star,
      style:
        "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
      selected: activeView.id === "all" && rating === "low",
      activate: () => {
        setPage(1);
        onViewChange("all", "low");
      },
    },
    {
      key: "suspended",
      label: "Đã đình chỉ",
      value: stats?.suspended,
      Icon: ShieldAlert,
      style: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
      selected: activeView.id === "suspended" && rating === "all",
      activate: () => {
        setPage(1);
        onViewChange("suspended");
      },
    },
  ];

  const courses = data?.data ?? [];
  const meta = data?.meta;
  const totalPages = meta ? Math.ceil(meta.total / meta.limit) : 0;
  const columns = createCourseColumns(pending);
  const sortOptions = pending
    ? [
        { value: "submittedAt:desc", label: "Mới gửi duyệt nhất" },
        { value: "submittedAt:asc", label: "Chờ duyệt lâu nhất" },
        ...generalSort,
      ]
    : generalSort;

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Quản lý khóa học</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Theo dõi khóa học và xử lý yêu cầu xét duyệt.
          </p>
        </div>
      </div>

      {data && !stats && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          API khóa học chưa trả số liệu tổng quan. Sau khi backend tải mã mới, bấm tải lại để xem số liệu.
          <Button variant="outline" size="sm" onClick={() => void refetch()}>Tải lại</Button>
        </div>
      )}

      <div
        className="grid gap-3 sm:grid-cols-3"
        aria-label="Tổng quan khóa học"
      >
        {summaries.map(
          ({ key, label, value, Icon, style, selected, activate }) => (
            <button
              key={key}
              type="button"
              aria-pressed={selected}
              onClick={activate}
              title={
                key === "low"
                  ? "Dưới 4 sao và có ít nhất 5 lượt đánh giá"
                  : undefined
              }
              className={
                "flex items-center gap-3 rounded-xl border bg-card p-3.5 text-left transition-colors hover:bg-muted/30 " +
                (selected ? "border-primary ring-1 ring-primary/30" : "")
              }
            >
              <span
                className={
                  "grid size-9 shrink-0 place-items-center rounded-lg " + style
                }
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <span>
                <span className="block text-xs font-medium text-muted-foreground">
                  {label}
                </span>
                <span className="block text-xl font-semibold tabular-nums">
                  {value == null ? "—" : count.format(value)}
                </span>
              </span>
            </button>
          ),
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3">
        <nav
          aria-label="Lọc khóa học theo trạng thái"
          className="flex flex-wrap gap-1.5"
        >
          {courseViews.map(({ id, label }) => (
            <Button
              key={id}
              type="button"
              size="sm"
              aria-pressed={id === activeView.id}
              variant={id === activeView.id ? "secondary" : "ghost"}
              onClick={() => onViewChange(id)}
            >
              {label}
            </Button>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={rating}
            onValueChange={(value) => {
              setPage(1);
              onViewChange(activeView.id, value as CourseRatingFilter | "all");
            }}
          >
            <SelectTrigger
              aria-label="Lọc theo điểm đánh giá"
              className="h-9 min-w-48"
            >
              <SelectValue>
                {ratingOptions.find(({ value }) => value === rating)?.label}
              </SelectValue>
            </SelectTrigger>
            <SelectContent align="start" alignItemWithTrigger={false}>
              {ratingOptions.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <CourseSortSelect
            value={sortBy + ":" + sortOrder}
            options={sortOptions}
            onChange={(value) => {
              const [field, direction] = value.split(":");
              handleSortChange(field, direction === "asc" ? "asc" : "desc");
            }}
          />
        </div>
      </div>

      {isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-4 text-sm"
        >
          Không tải được danh sách khóa học.
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Thử lại
          </Button>
        </div>
      )}

      <DataTable
        columns={columns}
        data={courses}
        page={page}
        totalPages={totalPages}
        loading={isLoading}
        isFetching={isFetching}
        refetch={refetch}
        pageSize={limit}
        onPageChange={setPage}
        onRowClick={(row) => navigate(`/courses/${row.id}`)}
        search={search}
        onSearchChange={setSearch}
        onPageSizeChange={(newLimit) => {
          setLimit(newLimit);
          setPage(1);
        }}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSortChange={handleSortChange}
        text={{
          searchPlaceholder: "Tìm kiếm tên khóa học...",
          reload: "Tải lại",
          rowsPerPage: "Dòng trên trang",
          noResults:
            pending && !debouncedSearch && rating === "all"
              ? "Chưa có khóa học chờ duyệt."
              : "Không có khóa học phù hợp.",
          pageOf: (p, tp) => `Trang ${p} / ${tp || 1}`,
          previous: "Trước",
          next: "Sau",
        }}
      />
    </div>
  );
}
