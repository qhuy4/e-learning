import { useState } from "react";
import { ArrowUpRight, RefreshCw, TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import { Button, buttonVariants } from "@fe/components/ui/button";
import { Skeleton } from "@fe/components/ui/skeleton";
import {
  StatisticsRangeFilter,
  recentDates,
} from "@/components/common/statistics-range";
import { DashboardCharts } from "@/features/dashboard/dashboard-charts";
import { DashboardMetrics } from "@/features/dashboard/dashboard-metrics";
import {
  DashboardRankings,
  WorkQueue,
} from "@/features/dashboard/dashboard-operations";
import { formatDate } from "@/features/dashboard/dashboard-format";
import { useDashboardStats } from "@/features/dashboard/use-dashboard";
import { DashboardContractError } from "@/features/dashboard/dashboard-contract";

export default function DashboardPage() {
  const [range, setRange] = useState(() => recentDates(30));
  const { data, error, isPending, isFetching, refetch } =
    useDashboardStats(range);
  const errorMessage =
    error instanceof DashboardContractError
      ? error.message
      : isAxiosError(error)
        ? error.response?.data?.error?.message
        : undefined;

  return (
    <main className="mx-auto w-full max-w-[100rem] space-y-6 px-4 py-5 sm:px-6 sm:py-7">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Tổng quan nền tảng
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi doanh thu, hoạt động học tập và các yêu cầu cần xử lý.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/payments"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Giao dịch khóa học <ArrowUpRight className="size-4" aria-hidden />
          </Link>
          <Link
            to="/bookings"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Lịch 1:1 <ArrowUpRight className="size-4" aria-hidden />
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              className={isFetching ? "size-4 animate-spin" : "size-4"}
              aria-hidden
            />{" "}
            Làm mới
          </Button>
        </div>
      </header>

      <div className="space-y-2">
        <StatisticsRangeFilter
          range={range}
          onChange={setRange}
          maxDays={366}
        />
        {data && (
          <p className="px-1 text-xs text-muted-foreground">
            Kỳ trước {formatDate(data.period.previousFrom)} –{" "}
            {formatDate(data.period.previousTo)} · Giờ Việt Nam
          </p>
        )}
      </div>

      {isPending ? (
        <div role="status" aria-label="Đang tải thống kê" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-36 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : data ? (
        <>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              Làm mới thất bại. Đang hiển thị số liệu đã tải trước đó.
            </p>
          )}
          <DashboardMetrics stats={data} />
          <WorkQueue work={data.work} />
          <DashboardCharts stats={data} />
          <DashboardRankings stats={data} />
        </>
      ) : (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4"
        >
          <TriangleAlert
            className="size-5 shrink-0 text-destructive"
            aria-hidden
          />
          <div className="flex-1">
            <p className="font-semibold">Không thể tải thống kê</p>
            <p className="text-sm text-muted-foreground">
              {errorMessage || "Vui lòng thử lại sau."}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            Thử lại
          </Button>
        </div>
      )}
    </main>
  );
}
