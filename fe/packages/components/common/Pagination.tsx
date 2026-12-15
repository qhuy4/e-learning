import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@fe/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

export interface PaginationProps {
  page: number;
  onPageChange: (page: number) => void;
  totalPages: number;
  totalItems: number;
  itemLabel?: string;
  limit?: number;
  onLimitChange?: (limit: number) => void;
  limitOptions?: number[];
  pageSizeSelectClassName?: string;
  className?: string;
}

export const Pagination = ({
  page,
  onPageChange,
  totalPages,
  totalItems,
  itemLabel = "items",
  limit,
  onLimitChange,
  limitOptions,
  pageSizeSelectClassName,
  className,
}: PaginationProps) => {
  const safeTotalPages = Math.max(1, totalPages);
  const start = totalItems ? (page - 1) * (limit ?? 8) + 1 : 0;
  const end = Math.min(page * (limit ?? 8), totalItems);
  const firstMiddle = Math.max(2, Math.min(page - 1, safeTotalPages - 3));
  const lastMiddle = Math.min(safeTotalPages - 1, firstMiddle + 2);
  const middlePages = Array.from(
    { length: Math.max(0, lastMiddle - firstMiddle + 1) },
    (_, index) => firstMiddle + index,
  );
  const pages = [
    1,
    ...(firstMiddle > 2 ? ["before"] : []),
    ...middlePages,
    ...(lastMiddle < safeTotalPages - 1 ? ["after"] : []),
    ...(safeTotalPages > 1 ? [safeTotalPages] : []),
  ];

  return (
    <nav
      aria-label={"Phân trang " + itemLabel}
      className={
        className ??
        "flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border border-m3-outline-variant/30 px-6 py-4"
      }
    >
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-m3-on-surface-variant">
        {limitOptions && onLimitChange && (
          <>
            <div className="flex items-center gap-2">
              <span>Số mục mỗi trang</span>
              <Select
                value={String(limit ?? limitOptions[0] ?? 8)}
                onValueChange={(value) => {
                  onLimitChange(Number(value));
                  onPageChange(1);
                }}
              >
                <SelectTrigger
                  aria-label="Số mục mỗi trang"
                  className={cn(
                    "min-w-16 bg-background tabular-nums",
                    pageSizeSelectClassName,
                  )}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent
                  align="start"
                  alignItemWithTrigger={false}
                  className={cn(
                    "min-w-16 p-1 tabular-nums",
                    pageSizeSelectClassName,
                  )}
                >
                  {limitOptions.map((opt) => (
                    <SelectItem
                      key={opt}
                      value={String(opt)}
                      className="px-2 py-1.5"
                    >
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <span className="text-m3-outline-variant">|</span>
          </>
        )}
        <span>
          Hiển thị {start}–{end} trong {totalItems} {itemLabel}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          aria-label="Trang trước"
          disabled={page === 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="w-9 h-9 rounded-full flex items-center justify-center bg-m3-surface-container hover:bg-m3-surface-container-high text-m3-on-surface-variant transition-colors disabled:opacity-40 cursor-pointer"
        >
          <ArrowLeft size={14} />
        </button>
        {pages.map((p) =>
          typeof p === "string" ? (
            <span
              key={p}
              aria-hidden="true"
              className="px-1 text-muted-foreground"
            >
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              aria-label={"Trang " + p}
              aria-current={page === p ? "page" : undefined}
              onClick={() => onPageChange(p)}
              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-colors cursor-pointer ${
                page === p
                  ? "bg-m3-primary-container text-white"
                  : "bg-m3-surface-container-low hover:bg-m3-surface-container-high text-m3-on-surface font-semibold"
              }`}
            >
              {p}
            </button>
          ),
        )}
        <button
          type="button"
          aria-label="Trang sau"
          disabled={page === safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          className="w-9 h-9 rounded-full flex items-center justify-center bg-m3-surface-container hover:bg-m3-surface-container-high text-m3-on-surface-variant transition-colors disabled:opacity-40 cursor-pointer"
        >
          <ArrowRight size={14} />
        </button>
      </div>
    </nav>
  );
};
