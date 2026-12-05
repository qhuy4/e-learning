import { useNavigate, useSearchParams } from "react-router-dom";
import { DataTable } from "@/components/common/data-table/data-table";
import { useListPage } from "@/components/common/page/use-list-page";
import { useAdminCourses } from "@/features/courses/hooks/use-admin-course";
import { createCourseColumns } from "@/features/courses/components/course-columns";
import { CourseStatus } from "@/features/courses/types/admin-course";
import { Button } from "@fe/components/ui/button";
import { CourseSortSelect } from "@fe/components/common/CourseSortSelect";

const courseViews = [
    { id: "pending", label: "Chờ duyệt", status: CourseStatus.PENDING_REVIEW },
    { id: "approved", label: "Đã duyệt", status: CourseStatus.APPROVED },
    { id: "rejected", label: "Bị từ chối", status: CourseStatus.REJECTED },
    { id: "all", label: "Tất cả", status: undefined },
];

const generalSort = [
    { value: "createdAt:desc", label: "Mới tạo nhất" },
    { value: "createdAt:asc", label: "Cũ nhất" },
    { value: "updatedAt:desc", label: "Mới cập nhật" },
    { value: "title:asc", label: "Tên A–Z" },
    { value: "title:desc", label: "Tên Z–A" },
    { value: "price:asc", label: "Giá thấp đến cao" },
    { value: "price:desc", label: "Giá cao đến thấp" },
    { value: "level:asc", label: "Trình độ tăng dần" },
    { value: "level:desc", label: "Trình độ giảm dần" },
    { value: "status:asc", label: "Trạng thái tăng dần" },
    { value: "status:desc", label: "Trạng thái giảm dần" },
];

export default function CourseListPage() {
    const [params, setParams] = useSearchParams();
    const activeView =
        courseViews.find(({ id }) => id === params.get("view")) ??
        courseViews[0];

    return (
        <CourseList
            key={activeView.id}
            activeView={activeView}
            onViewChange={(view) =>
                setParams(view === "pending" ? {} : { view })
            }
        />
    );
}

function CourseList({
    activeView,
    onViewChange,
}: {
    activeView: (typeof courseViews)[number];
    onViewChange: (view: string) => void;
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

    const { data, isLoading, refetch, isFetching } = useAdminCourses(
        page,
        limit,
        debouncedSearch || undefined,
        sortBy,
        sortOrder,
        activeView.status,
    );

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
                            variant={
                                id === activeView.id ? "secondary" : "ghost"
                            }
                            onClick={() => onViewChange(id)}
                        >
                            {label}
                        </Button>
                    ))}
                </nav>
                <CourseSortSelect
                    value={sortBy + ":" + sortOrder}
                    options={sortOptions}
                    onChange={(value) => {
                        const [field, direction] = value.split(":");
                        handleSortChange(
                            field,
                            direction === "asc" ? "asc" : "desc",
                        );
                    }}
                />
            </div>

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
                        pending && !debouncedSearch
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
