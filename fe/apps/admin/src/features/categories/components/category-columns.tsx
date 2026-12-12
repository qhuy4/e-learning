import { SortHeader } from "@fe/components/data-table/sort-header";
import { formatTableDate } from "@fe/components/data-table/table-date";
import { createColumnHelper } from "@tanstack/react-table";

import { type DataTableFeatures } from "@/components/common/data-table/data-table-features.ts";

import type { AdminCategory } from "@/features/categories/types/category";

const columnHelper = createColumnHelper<DataTableFeatures, AdminCategory>();

export function createCategoryColumns() {
  return columnHelper.columns([
    columnHelper.accessor("name", {
      header: (info) => <SortHeader label="Tên danh mục" columnId="name" info={info} />,
      cell: (info) => <span className="font-medium">{info.getValue()}</span>,
    }),
    columnHelper.accessor("slug", {
      header: "Đường dẫn",
      cell: (info) => (
        <span className="font-mono text-xs text-muted-foreground">{info.getValue()}</span>
      ),
    }),
    columnHelper.accessor("courseCount", {
      header: (info) => <SortHeader label="Khóa học" columnId="courseCount" info={info} />,
      cell: (info) => <span>{info.getValue() ?? 0}</span>,
    }),
    columnHelper.accessor("children", {
      header: "Danh mục con",
      cell: (info) => {
        const children = info.getValue();
        if (!children || children.length === 0) {
          return <span className="text-sm text-muted-foreground">—</span>;
        }
        return (
          <span className="text-sm">
            {children.length} danh mục con
          </span>
        );
      },
    }),
    columnHelper.accessor("createdAt", {
      header: (info) => <SortHeader label="Ngày tạo" columnId="createdAt" info={info} />,
      cell: (info) => (
        <span className="text-sm text-muted-foreground">
          {formatTableDate(info.getValue() as Date)}
        </span>
      ),
    }),
  ]);
}
