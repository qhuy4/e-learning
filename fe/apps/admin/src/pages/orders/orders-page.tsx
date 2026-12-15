import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DataTable } from "@/components/common/data-table/data-table";
import { useListPage } from "@/components/common/page/use-list-page";
import { useAdminOrders } from "@/features/orders/hooks/use-admin-order";
import { createOrderColumns } from "@/features/orders/components/order-columns";
import { orderStatusOptions } from "@/features/orders/types/admin-order";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@fe/components/ui/select";

const ALL_STATUS = "all";

const statusFilterOptions = [
  { value: ALL_STATUS, label: "Tất cả trạng thái" },
  ...orderStatusOptions,
];

export default function OrdersPage() {
  const navigate = useNavigate();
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
  } = useListPage({ sortBy: "createdAt", sortOrder: "desc" });

  const [statusFilter, setStatusFilter] = useState(ALL_STATUS);

  const { data, isLoading, refetch, isFetching } = useAdminOrders(
    page,
    limit,
    debouncedSearch || undefined,
    sortBy,
    sortOrder,
    statusFilter !== ALL_STATUS ? statusFilter : undefined,
  );

  const orders = data?.data ?? [];
  const meta = data?.meta;
  const totalPages = meta ? Math.ceil(meta.total / meta.limit) : 0;
  const columns = createOrderColumns();

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Quản lý đơn hàng</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Danh sách tất cả đơn hàng trên nền tảng
            {meta?.total !== undefined && ` — ${meta.total} đơn hàng`}
          </p>
        </div>
        <Select
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[190px]">
            <SelectValue>
              {statusFilterOptions.find((option) => option.value === statusFilter)?.label}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {statusFilterOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={orders}
        page={page}
        totalPages={totalPages}
        loading={isLoading}
        isFetching={isFetching}
        refetch={refetch}
        pageSize={limit}
        onPageChange={setPage}
        onRowClick={(row) => navigate(`/orders/${row.id}`)}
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
          searchPlaceholder: "Tìm kiếm mã đơn, tên học viên...",
          reload: "Tải lại",
          rowsPerPage: "Dòng trên trang",
          noResults: "Không có đơn hàng nào.",
          pageOf: (p, tp) => `Trang ${p} / ${tp || 1}`,
          previous: "Trước",
          next: "Sau",
        }}
      />
    </div>
  );
}
