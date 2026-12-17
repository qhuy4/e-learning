import { useState } from "react";
import { useNavigate } from "react-router";
import { Plus, Edit, Copy, Trash2, Eye } from "lucide-react";
import { toast } from "sonner";
import type { ColumnDef } from "@tanstack/react-table";

import {
  useGetCourses,
  useDeleteCourse,
} from "@/features/courses/hook/use-courses";
import { courseService } from "@/features/courses/services/course.service";
import { DataTable } from "@/components/common/data-table/data-table";
import type { DataTableFeatures } from "@/components/common/data-table/data-table-features";
import {
  LEVEL_LABELS,
  COURSE_STATUS_CONFIG,
} from "@/features/courses/types/course.constants";
import { getErrorMessage } from "@/shared/utils/error";
import { CourseStatus } from "@/features/courses/types/course.types";
import { canEditCourseContent } from "@fe/lib/course-editing";

const STATUS_LABELS: Record<number, string> = {
  1: "Bản nháp",
  2: "Chờ duyệt",
  3: "Đã duyệt",
  4: "Bị từ chối",
  5: "Đã xuất bản",
  6: "Lưu trữ",
  7: "Đã đình chỉ",
};

import { Button } from "@fe/components/ui/button";
import { Badge } from "@fe/components/ui/badge";
import { CourseSortSelect } from "@fe/components/common/CourseSortSelect";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@fe/components/ui/select";
import { ConfirmDialog } from "@/components/common/confirm-dialog";

const courseSortOptions = [
  { value: "createdAt:desc", label: "Mới tạo nhất" },
  { value: "createdAt:asc", label: "Cũ nhất" },
  { value: "updatedAt:desc", label: "Mới cập nhật" },
  { value: "title:asc", label: "Tên A–Z" },
  { value: "title:desc", label: "Tên Z–A" },
];

interface CourseRow {
  id: string;
  title: string;
  description: string | null;
  thumbnail: string | null;
  level: number;
  price: number;
  status: number;
  version: number | null;
  publishedAt: string | null;
}

export default function CoursesListPage() {
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");
  const [level, setLevel] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [sort, setSort] = useState(courseSortOptions[0].value);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [sortBy, sortOrder] = sort.split(":");
  const {
    data: coursesData,
    isLoading,
    isFetching,
    refetch,
  } = useGetCourses({
    page,
    limit: pageSize,
    keyword: keyword || undefined,
    level: level ? Number(level) : undefined,
    status: status ? Number(status) : undefined,
    sortBy,
    sortOrder: sortOrder === "asc" ? "asc" : "desc",
  });

  const courses = (coursesData?.data ?? []) as CourseRow[];
  const meta = coursesData?.meta;

  const { mutate: deleteCourse, isPending: isDeleting } = useDeleteCourse();

  const handleDelete = (id: string) => {
    setDeletingId(id);
  };

  const confirmDelete = () => {
    if (!deletingId) return;
    const tid = toast.loading("Đang xóa...");
    deleteCourse(deletingId, {
      onSuccess: () => {
        toast.success("Đã xóa khóa học.", { id: tid });
        setDeletingId(null);
      },
      onError: (err) => {
        toast.error(getErrorMessage(err), { id: tid });
        setDeletingId(null);
      },
    });
  };

  const handleClone = async (id: string) => {
    const tid = toast.loading("Đang sao chép khóa học...");
    try {
      const res = await courseService.cloneCourse(id);
      toast.success("Đã sao chép khóa học (bản nháp).", { id: tid });
      navigate(`/courses/${res.data.id}/edit`);
    } catch (err) {
      toast.error(getErrorMessage(err), { id: tid });
    }
  };

  const columns: ColumnDef<DataTableFeatures, CourseRow>[] = [
    {
      accessorKey: "thumbnail",
      header: "Ảnh",
      cell: ({ row }) => {
        const url = row.original.thumbnail;
        return (
          <div className="w-12 h-12 rounded-md overflow-hidden bg-muted shrink-0">
            {url ? (
              <img src={url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">
                Ảnh
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "title",
      header: "Tên khóa học",
      cell: ({ row }) => (
        <span className="font-medium line-clamp-1 max-w-[280px]">
          {row.original.title}
        </span>
      ),
    },
    {
      accessorKey: "level",
      header: "Cấp độ",
      cell: ({ row }) => (
        <span className="text-sm">
          {LEVEL_LABELS[row.original.level] ?? "—"}
        </span>
      ),
    },
    {
      accessorKey: "version",
      header: "Phiên bản",
      cell: ({ row }) => (
        <Badge variant="outline" className="text-xs font-medium tabular-nums">
          v{row.original.version ?? 1}
        </Badge>
      ),
    },
    {
      accessorKey: "status",
      header: "Trạng thái",
      cell: ({ row }) => {
        const cfg = COURSE_STATUS_CONFIG[row.original.status];
        return cfg ? (
          <Badge variant={cfg.variant} className={`${cfg.className} border-0`}>
            {cfg.label}
          </Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        );
      },
    },
    {
      accessorKey: "price",
      header: "Giá",
      cell: ({ row }) => (
        <span className="font-semibold text-primary">
          {row.original.price > 0
            ? `${Number(row.original.price).toLocaleString("vi-VN")} đ`
            : "Miễn phí"}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Thao tác",
      cell: ({ row }) => {
        const course = row.original;
        const editable = canEditCourseContent(course.status, course.publishedAt);
        return (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(`/courses/${course.id}/edit`)}
              className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg"
              title={editable ? "Chỉnh sửa" : "Xem khóa học"}
              aria-label={editable ? "Chỉnh sửa" : "Xem khóa học"}
            >
              {editable ? <Edit className="size-4" /> : <Eye className="size-4" />}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                handleClone(course.id);
              }}
              disabled={course.status === 6}
              className="h-8 w-8 text-muted-foreground hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg disabled:opacity-40"
              title={
                course.status === 6
                  ? "Version cũ đã lưu trữ, không sao chép được"
                  : "Nhân bản"
              }
            >
              <Copy className="h-4 w-4" />
            </Button>
            {(course.status === CourseStatus.DRAFT ||
              course.status === CourseStatus.REJECTED) &&
              !course.publishedAt && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(course.id);
                  }}
                  disabled={isDeleting}
                  className="h-8 w-8 text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg"
                  title="Xóa"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6  mx-auto p-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Khóa học của tôi
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Quản lý và cập nhật các khóa học của bạn
          </p>
        </div>
        <Button
          onClick={() => navigate("/courses/create")}
          className="shrink-0 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-700 hover:to-teal-600 text-white border-0 shadow-sm"
        >
          <Plus className="h-4 w-4 mr-2" />
          Tạo khóa học mới
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={level || "all"}
            onValueChange={(v) => {
              const next = v ?? "all";
              setLevel(next === "all" ? "" : next);
              setPage(1);
            }}
          >
            <SelectTrigger
              aria-label="Lọc theo cấp độ"
              className="h-9 min-w-[160px]"
            >
              {level ? LEVEL_LABELS[Number(level)] : "Tất cả cấp độ"}
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả cấp độ</SelectItem>
              <SelectItem value="1">Cơ bản</SelectItem>
              <SelectItem value="2">Trung bình</SelectItem>
              <SelectItem value="3">Nâng cao</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={status || "all"}
            onValueChange={(v) => {
              const next = v ?? "all";
              setStatus(next === "all" ? "" : next);
              setPage(1);
            }}
          >
            <SelectTrigger
              aria-label="Lọc theo trạng thái"
              className="h-9 min-w-[160px]"
            >
              {status ? STATUS_LABELS[Number(status)] : "Tất cả trạng thái"}
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="1">Bản nháp</SelectItem>
              <SelectItem value="2">Chờ duyệt</SelectItem>
              <SelectItem value="3">Đã duyệt</SelectItem>
              <SelectItem value="4">Bị từ chối</SelectItem>
              <SelectItem value="5">Đã xuất bản</SelectItem>
              <SelectItem value="6">Lưu trữ</SelectItem>
              <SelectItem value="7">Đã đình chỉ</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <CourseSortSelect
          value={sort}
          options={courseSortOptions}
          onChange={(value) => {
            setSort(value);
            setPage(1);
          }}
        />
      </div>

      <DataTable
        columns={columns}
        data={courses}
        page={page}
        pageSize={pageSize}
        totalPages={meta?.totalPages ?? 1}
        onPageChange={setPage}
        loading={isLoading}
        refetch={refetch}
        isFetching={isFetching}
        search={keyword}
        onSearchChange={(v) => {
          setKeyword(v);
          setPage(1);
        }}
        onPageSizeChange={(v) => {
          setPageSize(v);
          setPage(1);
        }}
        onRowClick={(row) => navigate(`/courses/${row.id}`)}
        text={{
          searchPlaceholder: "Tìm kiếm theo tên khóa học...",
          noResults: "Chưa có khóa học nào.",
          pageOf: (p, tp) => `Trang ${p} / ${tp || 1}`,
          previous: "Trước",
          next: "Sau",
        }}
      />

      <ConfirmDialog
        open={!!deletingId}
        onOpenChange={(open) => {
          if (!open) setDeletingId(null);
        }}
        title="Xóa khóa học?"
        description="Bạn có chắc chắn muốn xóa khóa học này? Hành động này không thể hoàn tác."
        confirmLabel="Xóa"
        onConfirm={confirmDelete}
        loading={isDeleting}
      />
    </div>
  );
}
