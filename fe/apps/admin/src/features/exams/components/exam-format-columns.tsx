import { SortHeader } from "@fe/components/data-table/sort-header";
import { formatTableDate } from "@fe/components/data-table/table-date";
import { createColumnHelper } from "@tanstack/react-table";

import { type DataTableFeatures } from "@/components/common/data-table/data-table-features.ts";
import type { AdminExamFormat } from "../types/exam";

const columnHelper = createColumnHelper<DataTableFeatures, AdminExamFormat>();

function formatDuration(seconds: number | null) {
  if (!seconds) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function createExamFormatColumns() {
  return columnHelper.columns([
    columnHelper.accessor("name", {
      header: (info) => <SortHeader label="Tên định dạng" columnId="name" info={info} />,
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    columnHelper.accessor("examTypeId", {
      header: (info) => <SortHeader label="Loại đề thi" columnId="examTypeId" info={info} />,
      cell: (info) => <span className="font-mono text-sm">{info.getValue()}</span>,
    }),
    columnHelper.accessor("durationSeconds", {
      header: (info) => <SortHeader label="Thời lượng" columnId="durationSeconds" info={info} />,
      cell: (info) => (
        <span className="text-sm text-muted-foreground">
          {formatDuration(info.getValue())}
        </span>
      ),
    }),
    columnHelper.accessor("isActive", {
      header: (info) => <SortHeader label="Trạng thái" columnId="isActive" info={info} />,
      cell: (info) => (
        <span
          className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
            info.getValue()
              ? "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400"
              : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
          }`}
        >
          {info.getValue() ? "Hoạt động" : "Tạm tắt"}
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
