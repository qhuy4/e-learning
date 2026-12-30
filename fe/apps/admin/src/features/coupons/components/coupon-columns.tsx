import { SortHeader } from "@fe/components/data-table/sort-header";
import { formatTableDate } from "@fe/components/data-table/table-date";
import { createColumnHelper } from "@tanstack/react-table";

import { type DataTableFeatures } from "@/components/common/data-table/data-table-features.ts";
import { Badge } from "@fe/components/ui/badge.tsx";
import {
  couponStatusClassName,
  formatCouponDiscount,
  couponScopeLabel,
  CouponScope,
} from "@/features/coupons/types/coupon";

import type { AdminCoupon } from "@/features/coupons/types/coupon";

const columnHelper = createColumnHelper<DataTableFeatures, AdminCoupon>();

export function createCouponColumns() {
  return columnHelper.columns([
    columnHelper.accessor("code", {
      header: (info) => <SortHeader label="Mã giảm giá" columnId="code" info={info} />,
      cell: (info) => (
        <div className="font-medium font-mono text-sm">{info.getValue()}</div>
      ),
    }),
    columnHelper.accessor("discountValue", {
      header: (info) => <SortHeader label="Giảm giá" columnId="discountValue" info={info} />,
      cell: (info) => {
        const coupon = info.row.original;
        return <span>{formatCouponDiscount(coupon)}</span>;
      },
    }),
    columnHelper.accessor("scope", {
      header: "Phạm vi",
      cell: (info) => {
        const scope = String(info.getValue()) as CouponScope;
        return <span>{couponScopeLabel[scope] ?? "N/A"}</span>;
      },
    }),
    columnHelper.accessor("usedCount", {
      header: (info) => <SortHeader label="Đã dùng" columnId="usedCount" info={info} />,
      cell: (info) => {
        const coupon = info.row.original;
        const limit = coupon.usageLimit;
        return (
          <span>
            {info.getValue()}
            {limit != null ? `/${limit}` : ""}
          </span>
        );
      },
    }),
    columnHelper.accessor("isActive", {
      header: "Trạng thái",
      cell: (info) => {
        const isActive = Boolean(info.getValue());
        return (
          <Badge className={isActive ? couponStatusClassName.active : couponStatusClassName.inactive}>
            {isActive ? "Đang sử dụng" : "Tạm dừng"}
          </Badge>
        );
      },
    }),
    columnHelper.accessor("validUntil", {
      header: (info) => <SortHeader label="Hết hạn" columnId="validUntil" info={info} />,
      cell: (info) => (
        <span className="text-sm text-muted-foreground">
          {formatTableDate(info.getValue() as Date)}
        </span>
      ),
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
