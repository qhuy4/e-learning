import { SortHeader } from "@fe/components/data-table/sort-header";
import { createColumnHelper } from "@tanstack/react-table";

import { type DataTableFeatures } from "@/components/common/data-table/data-table-features.ts";
import { Badge } from "@fe/components/ui/badge.tsx";
import {
  formatOrderAmount,
  formatOrderDate,
  getOrderStatusClassName,
  getOrderStatusLabel,
} from "@/features/orders/types/admin-order";

import type { AdminOrder } from "@/features/orders/types/admin-order";

const columnHelper = createColumnHelper<DataTableFeatures, AdminOrder>();

export function createOrderColumns() {
  return columnHelper.columns([
    columnHelper.accessor("orderCode", {
      header: (info) => <SortHeader label="Mã đơn" columnId="orderCode" info={info} />,
      cell: (info) => (
        <span className="font-mono text-sm font-semibold whitespace-nowrap">
          {info.getValue()}
        </span>
      ),
    }),
    columnHelper.accessor("userName", {
      header: () => <span className="font-medium">Học viên</span>,
      cell: (info) => {
        const name = info.getValue() || "—";
        const email = info.row.original.userEmail;
        return (
          <div className="min-w-0 max-w-[240px]">
            <div className="truncate font-medium">{name}</div>
            {email && (
              <div className="truncate text-xs text-muted-foreground">{email}</div>
            )}
          </div>
        );
      },
    }),
    columnHelper.accessor("itemCount", {
      header: "Số khóa học",
      cell: (info) => (
        <span className="tabular-nums text-sm">{info.getValue() ?? 0}</span>
      ),
    }),
    columnHelper.accessor("total", {
      header: (info) => (
        <SortHeader label="Tổng tiền" columnId="total" info={info} align="end" />
      ),
      cell: (info) => (
        <div className="text-right font-semibold tabular-nums whitespace-nowrap">
          {formatOrderAmount(info.getValue())}
        </div>
      ),
    }),
    columnHelper.accessor("status", {
      header: (info) => <SortHeader label="Trạng thái" columnId="status" info={info} />,
      cell: (info) => (
        <Badge className={`rounded-full whitespace-nowrap ${getOrderStatusClassName(info.getValue())}`}>
          {getOrderStatusLabel(info.getValue())}
        </Badge>
      ),
    }),
    columnHelper.accessor("createdAt", {
      header: (info) => <SortHeader label="Ngày tạo" columnId="createdAt" info={info} />,
      cell: (info) => (
        <span className="text-sm text-muted-foreground whitespace-nowrap">
          {formatOrderDate(info.getValue() as Date, true)}
        </span>
      ),
    }),
  ]);
}
