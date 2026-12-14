import { createColumnHelper } from "@tanstack/react-table";
import { ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import type { HeaderContext } from "@tanstack/react-table";

import { type DataTableFeatures } from "@/components/common/data-table/data-table-features.ts";
import { Badge } from "@fe/components/ui/badge.tsx";
import {
  formatOrderAmount,
  formatOrderDate,
  getOrderStatusClassName,
  getOrderStatusLabel,
} from "@/features/orders/types/admin-order";

const columnHelper = createColumnHelper<DataTableFeatures, any>();

interface TableMetaType {
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  onSortChange?: (sortBy: string, sortOrder: "asc" | "desc") => void;
}

function SortHeader<TValue>({
  label,
  columnId,
  info,
  align = "start",
}: {
  label: string;
  columnId: string;
  info: HeaderContext<DataTableFeatures, any, TValue>;
  align?: "start" | "end";
}) {
  const meta = info.table.options.meta as TableMetaType | undefined;
  const isSorted = meta?.sortBy === columnId;
  const sortOrder = isSorted ? meta?.sortOrder : null;

  return (
    <button
      type="button"
      className={`flex items-center gap-1 cursor-pointer select-none hover:text-foreground font-medium bg-transparent border-none p-0 outline-none ${
        align === "end" ? "w-full justify-end text-right" : "text-left"
      }`}
      onClick={(e) => {
        e.stopPropagation();
        const nextOrder = sortOrder === "asc" ? "desc" : "asc";
        meta?.onSortChange?.(columnId, nextOrder);
      }}
    >
      <span>{label}</span>
      {sortOrder === "asc" ? (
        <ArrowUp className="h-3.5 w-3.5 ml-1" />
      ) : sortOrder === "desc" ? (
        <ArrowDown className="h-3.5 w-3.5 ml-1" />
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 ml-1 text-muted-foreground/30" />
      )}
    </button>
  );
}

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
