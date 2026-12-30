import type { ReactNode } from "react";
import type { DataTableProps } from "@fe/components/data-table/data-table";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DataTable } from "@/components/common/data-table/data-table";
import { useListPage } from "@/components/common/page/use-list-page";
import { Button } from "@fe/components/ui/button";
import { Plus, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";

function formatDeletedAt(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const TAB_CLASS = "rounded-md px-3 py-1.5 text-sm font-medium transition-colors";

interface DeletedExamRow {
  id: number;
  name: string;
  description: string | null;
  deletedAt?: string | null;
}

interface Props<T extends { id: number }> {
  route: string;
  title: string;
  caption: string;
  entityName: string;
  rows: T[];
  columns: DataTableProps<T>["columns"];
  loading: boolean;
  fetching: boolean;
  refetch: () => void;
  deletedRows: DeletedExamRow[];
  loadingDeleted: boolean;
  restoring: boolean;
  restore: (row: DeletedExamRow) => void;
  titleColumn?: string;
  descriptionColumn?: string;
  extraAction?: ReactNode;
}

export function ExamManagementList<T extends { id: number }>({
  route, title, caption, entityName, rows, columns, loading, fetching, refetch,
  deletedRows, loadingDeleted, restoring, restore,
  titleColumn = "Tên " + entityName, descriptionColumn = "Mô tả", extraAction,
}: Props<T>) {
  const navigate = useNavigate();
  const { page, limit, search, sortBy, sortOrder, setPage, setLimit, setSearch, handleSortChange } = useListPage();
  const [tab, setTab] = useState<"active" | "deleted">("active");

  return (
    <div className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="text-sm text-muted-foreground mt-1">{caption}</p>
        </div>
        <div className="flex items-center gap-2">
          {extraAction}
          <Link to={route + "/create"} className="inline-flex items-center justify-center gap-1.5 px-2.5 h-8 rounded-lg bg-primary text-primary-foreground hover:bg-primary/80 text-sm font-medium transition-all">
            <Plus className="h-4 w-4" />
            Tạo {entityName}
          </Link>
        </div>
      </div>

      {/* Tab: đang hoạt động / đã xóa mềm */}
      <div className="mb-4 flex w-fit items-center gap-1 rounded-lg border bg-muted/40 p-1">
        <button
          type="button"
          onClick={() => setTab("active")}
          className={`${TAB_CLASS} ${
            tab === "active"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Đang hoạt động
        </button>
        <button
          type="button"
          onClick={() => setTab("deleted")}
          className={`${TAB_CLASS} ${
            tab === "deleted"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Đã xóa{deletedRows.length > 0 ? ` (${deletedRows.length})` : ""}
        </button>
      </div>

      {tab === "active" ? (
        <DataTable
          columns={columns}
          data={rows.slice((page - 1) * limit, page * limit)}
          page={page}
          totalPages={Math.ceil(rows.length / limit) || 1}
          loading={loading}
          isFetching={fetching}
          refetch={refetch}
          pageSize={limit}
          onPageChange={setPage}
          onRowClick={(row) => navigate(route + "/" + row.id)}
          search={search}
          onSearchChange={setSearch}
          onPageSizeChange={(newLimit) => { setLimit(newLimit); setPage(1); }}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSortChange={handleSortChange}
          text={{
            searchPlaceholder: "Tìm kiếm " + entityName + "...",
            reload: "Tải lại",
            rowsPerPage: "Dòng trên trang",
            noResults: "Không có " + entityName + " nào.",
            pageOf: (p, tp) => `Trang ${p} / ${tp || 1}`,
            previous: "Trước",
            next: "Sau",
          }}
        />
      ) : loadingDeleted ? (
        <div className="animate-pulse space-y-2">
          <div className="h-10 bg-muted rounded" />
          <div className="h-10 bg-muted rounded" />
        </div>
      ) : deletedRows.length === 0 ? (
        <div className="rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">
          Không có {entityName} nào trong mục "Đã xóa".
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">{titleColumn}</th>
                <th className="px-4 py-2.5 font-medium">{descriptionColumn}</th>
                <th className="px-4 py-2.5 font-medium">Ngày xóa</th>
                <th className="px-4 py-2.5 text-right font-medium">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {deletedRows.map((type) => (
                <tr key={type.id} className="border-b transition-colors last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-2.5 font-medium">{type.name}</td>
                  <td className="max-w-80 truncate px-4 py-2.5 text-muted-foreground" title={type.description ?? undefined}>
                    {type.description ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">{formatDeletedAt(type.deletedAt)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      disabled={restoring}
                      onClick={() => restore(type)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Khôi phục
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
