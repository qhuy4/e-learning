import { SortHeader } from "@fe/components/data-table/sort-header";
import { formatTableDateTime } from "@fe/components/data-table/table-date";
import { createColumnHelper } from "@tanstack/react-table";

import { type DataTableFeatures } from "@/components/common/data-table/data-table-features.ts";
import { Badge } from "@fe/components/ui/badge.tsx";
import {
  type Payment,
  paymentStatusLabel,
  paymentStatusClassName,
  paymentGatewayLabel,
  formatPaymentAmount,
} from "@/features/payments/types/payments";

const columnHelper = createColumnHelper<DataTableFeatures, Payment>();

export function createPaymentColumns() {
  return columnHelper.columns([
    columnHelper.accessor("orderId", {
      header: "Đơn hàng",
      cell: (info) => (
        <span className="text-sm font-medium">#{info.getValue()}</span>
      ),
    }),
    columnHelper.accessor("gateway", {
      header: "Cổng thanh toán",
      cell: (info) => {
        const gateway = info.getValue();
        return (
          <span className="text-sm">{paymentGatewayLabel[gateway as keyof typeof paymentGatewayLabel] ?? gateway}</span>
        );
      },
    }),
    columnHelper.accessor("amount", {
      header: (info) => <SortHeader label="Số tiền" columnId="amount" info={info} />,
      cell: (info) => (
        <span className="text-sm font-medium">{formatPaymentAmount(info.getValue())}</span>
      ),
    }),
    columnHelper.accessor("currency", {
      header: "Tiền tệ",
      cell: (info) => (
        <span className="text-sm text-muted-foreground">{info.getValue()}</span>
      ),
    }),
    columnHelper.accessor("status", {
      header: "Trạng thái",
      cell: (info) => {
        const status = info.getValue() as keyof typeof paymentStatusLabel;
        return (
          <Badge className={paymentStatusClassName[status]}>
            {paymentStatusLabel[status] ?? status}
          </Badge>
        );
      },
    }),
    columnHelper.accessor("transactionId", {
      header: "Mã GD",
      cell: (info) => (
        <span className="text-sm text-muted-foreground font-mono text-xs">
          {info.getValue() ?? "—"}
        </span>
      ),
    }),
    columnHelper.accessor("paidAt", {
      header: (info) => <SortHeader label="Ngày thanh toán" columnId="paidAt" info={info} />,
      cell: (info) => (
        <span className="text-sm text-muted-foreground">
          {formatTableDateTime(info.getValue() as Date)}
        </span>
      ),
    }),
    columnHelper.accessor("createdAt", {
      header: (info) => <SortHeader label="Ngày tạo" columnId="createdAt" info={info} />,
      cell: (info) => (
        <span className="text-sm text-muted-foreground">
          {formatTableDateTime(info.getValue() as Date)}
        </span>
      ),
    }),
  ]);
}
