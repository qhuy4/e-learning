import { SortHeader } from "@fe/components/data-table/sort-header";
import { formatTableDate } from "@fe/components/data-table/table-date";
import { createColumnHelper } from "@tanstack/react-table";

import { type DataTableFeatures } from "@/components/common/data-table/data-table-features.ts";
import { Badge } from "@fe/components/ui/badge.tsx";
import { EnrollmentStatus, enrollmentStatusLabel, enrollmentStatusClassName } from "@/features/enrollments/types/enrollment";

import type { AdminEnrollment } from "@/features/enrollments/types/enrollment";

const columnHelper = createColumnHelper<DataTableFeatures, AdminEnrollment>();

export function createEnrollmentColumns() {
  return columnHelper.columns([
    columnHelper.accessor("userName", {
      header: (info) => <SortHeader label="Học viên" columnId="userName" info={info} />,
      cell: (info) => (
        <div className="max-w-[200px] truncate font-medium">{info.getValue()}</div>
      ),
    }),
    columnHelper.accessor("courseTitle", {
      header: (info) => <SortHeader label="Khóa học" columnId="courseTitle" info={info} />,
      cell: (info) => (
        <div className="max-w-[250px] truncate">{info.getValue()}</div>
      ),
    }),
    columnHelper.accessor("progress", {
      header: (info) => <SortHeader label="Tiến độ" columnId="progress" info={info} />,
      cell: (info) => {
        const value = info.getValue() as number;
        return (
          <div className="flex items-center gap-2">
            <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full"
                style={{ width: `${value}%` }}
              />
            </div>
            <span className="text-sm">{value}%</span>
          </div>
        );
      },
    }),
    columnHelper.accessor("status", {
      header: (info) => <SortHeader label="Trạng thái" columnId="status" info={info} />,
      cell: (info) => {
        const status = Number(info.getValue()) as EnrollmentStatus;
        const label = enrollmentStatusLabel[status] ?? "N/A";
        const className = enrollmentStatusClassName[status] ?? "";
        return <Badge className={className}>{label}</Badge>;
      },
    }),
    columnHelper.accessor("createdAt", {
      header: (info) => <SortHeader label="Ngày ghi danh" columnId="createdAt" info={info} />,
      cell: (info) => (
        <span className="text-sm text-muted-foreground">
          {formatTableDate(info.getValue() as Date)}
        </span>
      ),
    }),
  ]);
}
