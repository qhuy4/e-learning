import { SortHeader } from "@fe/components/data-table/sort-header";
import { formatTableDate } from "@fe/components/data-table/table-date";
import { createColumnHelper } from "@tanstack/react-table";

import { type DataTableFeatures } from "@/components/common/data-table/data-table-features.ts";
import { Badge } from "@fe/components/ui/badge.tsx";
import {
  type InstructorPayout,
  payoutStatusLabel,
  payoutStatusClassName,
  paymentMethodLabel,
  formatCurrency,
} from "@/features/earnings/types/earnings";

const columnHelper = createColumnHelper<DataTableFeatures, InstructorPayout>();

function formatPeriod(start: string, end: string) {
  return `${formatTableDate(start)} - ${formatTableDate(end)}`;
}

export function createPayoutColumns() {
  return columnHelper.columns([
    columnHelper.accessor("instructor", {
      header: "Giảng viên",
      cell: (info) => {
        const instructor = info.getValue();
        return (
          <div className="font-medium text-sm">
            {instructor?.name ?? "—"}
          </div>
        );
      },
    }),
    columnHelper.accessor("periodStart", {
      header: (info) => <SortHeader label="Kỳ thanh toán" columnId="periodStart" info={info} />,
      cell: (info) => {
        const row = info.row.original;
        return (
          <span className="text-sm">
            {formatPeriod(row.periodStart, row.periodEnd)}
          </span>
        );
      },
    }),
    columnHelper.accessor("totalGross", {
      header: (info) => <SortHeader label="Tổng gross" columnId="totalGross" info={info} />,
      cell: (info) => (
        <span className="text-sm">{formatCurrency(info.getValue())}</span>
      ),
    }),
    columnHelper.accessor("totalPlatformFee", {
      header: "Platform fee",
      cell: (info) => (
        <span className="text-sm text-muted-foreground">
          {formatCurrency(info.getValue())}
        </span>
      ),
    }),
    columnHelper.accessor("totalInstructorAmount", {
      header: (info) => <SortHeader label="Giảng viên nhận" columnId="totalInstructorAmount" info={info} />,
      cell: (info) => (
        <span className="text-sm font-medium text-green-600">
          {formatCurrency(info.getValue())}
        </span>
      ),
    }),
    columnHelper.accessor("status", {
      header: "Trạng thái",
      cell: (info) => {
        const status = info.getValue() as keyof typeof payoutStatusLabel;
        return (
          <Badge className={payoutStatusClassName[status]}>
            {payoutStatusLabel[status] ?? status}
          </Badge>
        );
      },
    }),
    columnHelper.accessor("paymentMethod", {
      header: "Phương thức",
      cell: (info) => {
        const method = info.getValue() as keyof typeof paymentMethodLabel;
        return (
          <span className="text-sm">
            {paymentMethodLabel[method] ?? method}
          </span>
        );
      },
    }),
    columnHelper.accessor("paidAt", {
      header: (info) => <SortHeader label="Ngày thanh toán" columnId="paidAt" info={info} />,
      cell: (info) => (
        <span className="text-sm text-muted-foreground">
          {formatTableDate(info.getValue() as Date)}
        </span>
      ),
    }),
  ]);
}
