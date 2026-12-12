import { SortHeader } from "@fe/components/data-table/sort-header";
import { formatTableDate } from "@fe/components/data-table/table-date";
import { createColumnHelper } from "@tanstack/react-table";

import { type DataTableFeatures } from "@/components/common/data-table/data-table-features.ts";
import type { AdminExamType } from "../types/exam";

const columnHelper = createColumnHelper<DataTableFeatures, AdminExamType>();

export function createExamTypeColumns() {
  return columnHelper.columns([
    columnHelper.accessor("name", {
      header: (info) => <SortHeader label="Tên loại đề thi" columnId="name" info={info} />,
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    columnHelper.accessor("description", {
      header: "Mô tả",
      cell: (info) => (
        <span className="text-sm text-muted-foreground truncate max-w-[200px] block">
          {info.getValue() ?? "—"}
        </span>
      ),
    }),
    columnHelper.accessor("createdAt", {
      header: (info) => <SortHeader label="Ngày tạo" columnId="createdAt" info={info} />,
      cell: (info) => (
        <span className="text-sm text-muted-foreground">
          {formatTableDate(info.getValue())}
        </span>
      ),
    }),
  ]);
}
