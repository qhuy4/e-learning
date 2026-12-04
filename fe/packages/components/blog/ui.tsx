import { AlertCircle, BookOpenText } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../ui/button";
import { statusLabels, type Status } from "./model";

const statusStyle: Record<Status, string> = {
  DRAFT: "bg-muted text-muted-foreground",
  PENDING_REVIEW: "bg-amber-500/14 text-amber-700 dark:text-amber-300",
  REJECTED: "bg-destructive/12 text-destructive",
  PUBLISHED: "bg-emerald-500/14 text-emerald-700 dark:text-emerald-300",
  ARCHIVED: "bg-muted text-muted-foreground",
};
export function BlogStatus({ status }: { status: Status }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle[status]}`}
    >
      {statusLabels[status]}
    </span>
  );
}
export function BlogSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-label="Đang tải"
      aria-busy="true"
    >
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="h-48 animate-pulse rounded-2xl bg-muted" />
      ))}
    </div>
  );
}
export function BlogState({
  title,
  detail,
  retry,
  children,
}: {
  title: string;
  detail?: string;
  retry?: () => void;
  children?: ReactNode;
}) {
  const Icon = retry ? AlertCircle : BookOpenText;
  return (
    <div className="grid justify-items-center gap-3 rounded-2xl border border-dashed px-5 py-12 text-center">
      <Icon className="size-7 text-muted-foreground" aria-hidden />
      <h2 className="text-lg font-semibold">{title}</h2>
      {detail && (
        <p className="max-w-md text-sm text-muted-foreground">{detail}</p>
      )}
      {retry && (
        <Button variant="outline" onClick={retry}>
          Thử lại
        </Button>
      )}
      {children}
    </div>
  );
}
export function BlogPagination({
  page,
  limit,
  total,
  onPage,
}: {
  page: number;
  limit: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const maximum = Math.max(1, Math.ceil(total / limit));
  if (maximum <= 1) return null;
  return (
    <nav
      className="flex justify-center items-center gap-3"
      aria-label="Phân trang bài viết"
    >
      <Button
        variant="outline"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        Trang trước
      </Button>
      <span className="text-sm tabular-nums">
        {page} / {maximum}
      </span>
      <Button
        variant="outline"
        disabled={page >= maximum}
        onClick={() => onPage(page + 1)}
      >
        Trang sau
      </Button>
    </nav>
  );
}
