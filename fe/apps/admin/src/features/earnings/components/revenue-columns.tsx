import { SortHeader } from "@fe/components/data-table/sort-header";
import { formatTableDate } from "@fe/components/data-table/table-date";
import { createColumnHelper } from "@tanstack/react-table";

import { type DataTableFeatures } from "@/components/common/data-table/data-table-features.ts";
import { Badge } from "@fe/components/ui/badge.tsx";
import {
  type RevenueSplit,
  revenueSplitPayoutStatusLabel,
  revenueSplitPayoutStatusClassName,
  formatCurrency,
} from "@/features/earnings/types/earnings";

const columnHelper = createColumnHelper<DataTableFeatures, RevenueSplit>();

export function createRevenueSplitColumns() {
  return columnHelper.columns([
    columnHelper.accessor("course", {
      header: "Khóa học",
      cell: (info) => {
        const course = info.getValue();
        return (
          <div className="font-medium text-sm">
            {course?.title ?? "—"}
          </div>
        );
      },
    }),
    columnHelper.accessor("instructor", {
      header: "Giảng viên",
      cell: (info) => {
        const instructor = info.getValue();
        return <span className="text-sm">{instructor?.name ?? "—"}</span>;
      },
    }),
    columnHelper.accessor("grossAmount", {
      header: (info) => <SortHeader label="Doanh thu" columnId="grossAmount" info={info} />,
      cell: (info) => (
        <span className="text-sm font-medium">{formatCurrency(info.getValue())}</span>
      ),
    }),
    columnHelper.accessor("platformFeeAmount", {
      header: "Platform fee",
      cell: (info) => (
        <span className="text-sm text-muted-foreground">
          {formatCurrency(info.getValue())}
        </span>
      ),
    }),
    columnHelper.accessor("instructorAmount", {
      header: (info) => <SortHeader label="Giảng viên nhận" columnId="instructorAmount" info={info} />,
      cell: (info) => (
        <span className="text-sm font-medium text-green-600">
          {formatCurrency(info.getValue())}
        </span>
      ),
    }),
    columnHelper.accessor("payoutStatus", {
      header: "Trạng thái",
      cell: (info) => {
        const status = info.getValue() as keyof typeof revenueSplitPayoutStatusLabel;
        return (
          <Badge className={revenueSplitPayoutStatusClassName[status]}>
            {revenueSplitPayoutStatusLabel[status] ?? status}
          </Badge>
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
