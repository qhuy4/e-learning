import type { ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  Banknote,
  BookOpen,
  CalendarDays,
  GraduationCap,
  Receipt,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Card, CardContent } from "@fe/components/ui/card";
import type { DashboardStats } from "./dashboard.service";
import { formatCount, formatMoney } from "./dashboard-format";

interface Metric {
  label: string;
  value: number;
  Icon: LucideIcon;
  money?: boolean;
  comparison: { current: number; previous: number };
  detail?: ReactNode;
}

function MetricCard({ label, value, Icon, money, comparison, detail }: Metric) {
  const { current, previous } = comparison;
  const change = current - previous;
  const delta = previous ? (change / previous) * 100 : null;
  const Direction = change > 0 ? ArrowUp : ArrowDown;
  const tone =
    change > 0
      ? "text-emerald-700 dark:text-emerald-400"
      : change < 0
        ? "text-rose-700 dark:text-rose-400"
        : "text-muted-foreground";

  return (
    <Card className="h-full gap-0 py-0 shadow-none">
      <CardContent className="flex h-full flex-col gap-3 p-4 xl:p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="pt-1.5 text-sm font-medium text-muted-foreground">
            {label}
          </h3>
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <Icon className="size-4" aria-hidden />
          </span>
        </div>
        <p className="break-words text-[clamp(1.25rem,2vw,1.75rem)] font-semibold leading-tight tracking-tight tabular-nums">
          {money ? formatMoney(value) : formatCount(value)}
        </p>
        {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
        <div className="mt-auto flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-xs">
          <span
            className={`inline-flex items-center gap-0.5 font-semibold ${tone}`}
          >
            {change !== 0 && <Direction className="size-3" aria-hidden />}
            {delta === null && change !== 0
              ? money
                ? formatMoney(change)
                : `+${formatCount(change)}`
              : `${change > 0 ? "+" : ""}${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(delta ?? 0)}%`}
          </span>
          <span className="text-muted-foreground">
            so với kỳ trước ·{" "}
            {money ? formatMoney(previous) : formatCount(previous)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

export function DashboardMetrics({ stats }: { stats: DashboardStats }) {
  const { current, previous, totals } = stats;
  const financial: Metric[] = [
    {
      label: "Tổng doanh thu",
      Icon: Wallet,
      money: true,
      value: current.courseRevenue + current.bookingRevenue,
      comparison: {
        current: current.courseRevenue + current.bookingRevenue,
        previous: previous.courseRevenue + previous.bookingRevenue,
      },
    },
    {
      label: "Doanh thu khóa học",
      Icon: BookOpen,
      money: true,
      value: current.courseRevenue,
      comparison: {
        current: current.courseRevenue,
        previous: previous.courseRevenue,
      },
    },
    {
      label: "Doanh thu đặt lịch 1:1",
      Icon: CalendarDays,
      money: true,
      value: current.bookingRevenue,
      comparison: {
        current: current.bookingRevenue,
        previous: previous.bookingRevenue,
      },
    },
    {
      label: "Hoa hồng nền tảng",
      Icon: Banknote,
      money: true,
      value: current.commission,
      comparison: {
        current: current.commission,
        previous: previous.commission,
      },
    },
  ];
  const transactions = current.courseTransactions + current.bookingTransactions;
  const operations: Metric[] = [
    {
      label: "Học viên",
      Icon: Users,
      value: totals.students,
      detail: `${formatCount(current.newStudents)} học viên mới trong kỳ`,
      comparison: {
        current: current.newStudents,
        previous: previous.newStudents,
      },
    },
    {
      label: "Giảng viên",
      Icon: GraduationCap,
      value: totals.instructors,
      detail: `${formatCount(current.newInstructors)} giảng viên mới trong kỳ`,
      comparison: {
        current: current.newInstructors,
        previous: previous.newInstructors,
      },
    },
    {
      label: "Khóa học",
      Icon: BookOpen,
      value: totals.courses,
      detail: `${formatCount(current.newCourses)} khóa mới trong kỳ`,
      comparison: {
        current: current.newCourses,
        previous: previous.newCourses,
      },
    },
    {
      label: "Giao dịch thành công",
      Icon: Receipt,
      value: transactions,
      detail: `${formatCount(current.courseTransactions)} đơn khóa học · ${formatCount(current.bookingTransactions)} lịch có phí`,
      comparison: {
        current: transactions,
        previous: previous.courseTransactions + previous.bookingTransactions,
      },
    },
    {
      label: "Yêu cầu rút tiền",
      Icon: Banknote,
      value: current.payoutRequests,
      detail: "Yêu cầu được tạo trong kỳ",
      comparison: {
        current: current.payoutRequests,
        previous: previous.payoutRequests,
      },
    },
  ];

  return (
    <>
      <section aria-labelledby="financial-heading" className="space-y-3">
        <div>
          <h2 id="financial-heading" className="font-semibold">
            Doanh thu trong kỳ
          </h2>
          <p className="text-sm text-muted-foreground">
            Số tiền đã thu bằng VND sau giảm giá. Hoa hồng lấy từ sổ phân chia
            doanh thu.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {financial.map((item) => (
            <MetricCard key={item.label} {...item} />
          ))}
        </div>
        {(current.missingSplits > 0 ||
          current.estimatedOrderDates > 0 ||
          previous.missingSplits > 0 ||
          previous.estimatedOrderDates > 0 ||
          stats.undatedPaidOrders > 0) && (
          <div className="space-y-1 rounded-lg border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
            {(current.missingSplits > 0 || previous.missingSplits > 0) && (
              <p>
                Hoa hồng chưa bao gồm các khoản chưa có bản ghi phân chia (
                {formatCount(current.missingSplits)} kỳ này,{" "}
                {formatCount(previous.missingSplits)} kỳ trước).
              </p>
            )}
            {(current.estimatedOrderDates > 0 ||
              previous.estimatedOrderDates > 0) && (
              <p>
                Dùng ngày tạo cho đơn hàng thiếu ngày thanh toán (
                {formatCount(current.estimatedOrderDates)} kỳ này,{" "}
                {formatCount(previous.estimatedOrderDates)} kỳ trước).
              </p>
            )}
            {stats.undatedPaidOrders > 0 && (
              <p>
                {formatCount(stats.undatedPaidOrders)} đơn hàng đã thanh toán
                thiếu cả ngày tạo và ngày thanh toán, nên chưa được tính vào các
                kỳ.
              </p>
            )}
          </div>
        )}
      </section>
      <section aria-labelledby="operations-heading" className="space-y-3">
        <div>
          <h2 id="operations-heading" className="font-semibold">
            Hoạt động nền tảng
          </h2>
          <p className="text-sm text-muted-foreground">
            Học viên, giảng viên và khóa học hiển thị tổng hiện tại. So sánh dựa
            trên số lượng mới trong từng kỳ.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {operations.map((item) => (
            <MetricCard key={item.label} {...item} />
          ))}
        </div>
      </section>
    </>
  );
}
