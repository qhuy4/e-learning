import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  FileCheck,
  GraduationCap,
  Star,
  Wallet,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@fe/components/ui/card";
import type { DashboardStats } from "./dashboard.service";
import { formatCount, formatMoney } from "./dashboard-format";

const tasks = [
  {
    key: "courses",
    label: "Khóa học chờ duyệt",
    href: "/courses",
    Icon: BookOpen,
  },
  {
    key: "instructors",
    label: "Hồ sơ giảng viên chờ duyệt",
    href: "/instructors/applications?status=PENDING_REVIEW",
    Icon: GraduationCap,
  },
  {
    key: "articles",
    label: "Bài viết chờ duyệt",
    href: "/blog?status=PENDING_REVIEW",
    Icon: FileCheck,
  },
  {
    key: "payouts",
    label: "Yêu cầu rút tiền chờ duyệt",
    href: "/payout-requests",
    Icon: Wallet,
  },
  {
    key: "lowRatedCourses",
    label: "Khóa học có đánh giá thấp",
    note: "Đang xuất bản · dưới 4 sao · từ 5 đánh giá",
    href: "/courses?view=published&rating=low",
    Icon: Star,
  },
] as const;

export function WorkQueue({ work }: { work: DashboardStats["work"] }) {
  return (
    <Card className="gap-4 shadow-none">
      <CardHeader>
        <CardTitle>Công việc cần xử lý</CardTitle>
        <CardDescription>
          Số lượng đang chờ tại thời điểm hiện tại
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {tasks.map(({ key, label, href, Icon, ...rest }) => (
            <li key={key} className="min-w-0">
              <Link
                to={href}
                className="flex h-full min-h-14 items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-snug">
                    {label}
                  </span>
                  {"note" in rest && (
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {rest.note}
                    </span>
                  )}
                </span>
                <span
                  className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold tabular-nums ${work[key] > 0 ? "bg-amber-500/10 text-amber-800 dark:text-amber-300" : "bg-muted text-muted-foreground"}`}
                >
                  {formatCount(work[key])}
                </span>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

interface RankedEntry {
  key: string;
  label: string;
  detail: string;
  amount: number;
  href?: string;
}

function Ranking({
  title,
  description,
  entries,
}: {
  title: string;
  description: string;
  entries: RankedEntry[];
}) {
  return (
    <Card className="min-w-0 gap-4 shadow-none">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">
            Chưa có giao dịch phù hợp trong kỳ.
          </p>
        ) : (
          <ol className="divide-y">
            {entries.map(({ key, label, detail, amount, href }, index) => (
              <li
                key={key}
                className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <span
                  className="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-xs font-semibold tabular-nums text-muted-foreground"
                  aria-hidden
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  {href ? (
                    <Link
                      to={href}
                      className="group inline-flex max-w-full items-center gap-1 text-sm font-medium hover:underline"
                    >
                      <span className="truncate" title={label}>
                        {label}
                      </span>
                      <ArrowUpRight
                        className="size-3.5 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    </Link>
                  ) : (
                    <p className="truncate text-sm font-medium">{label}</p>
                  )}
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {detail}
                  </p>
                </div>
                <span className="shrink-0 text-right text-xs font-semibold tabular-nums sm:text-sm">
                  {formatMoney(amount)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

export function DashboardRankings({ stats }: { stats: DashboardStats }) {
  const courses = stats.topCourses.map((item) => ({
    key: item.rootId,
    label: item.title,
    detail: `${formatCount(item.sales)} lượt bán`,
    amount: item.revenue,
    href: item.id ? `/courses/${item.id}` : undefined,
  }));
  const instructors = stats.topInstructors.map((item) => ({
    key: item.id,
    label: item.name,
    detail: `Khóa học ${formatMoney(item.courseRevenue)} · Lịch 1:1 ${formatMoney(item.bookingRevenue)}`,
    amount: item.courseRevenue + item.bookingRevenue,
    href: `/instructors/${item.id}`,
  }));

  return (
    <section
      aria-label="Xếp hạng trong kỳ"
      className="grid gap-4 lg:grid-cols-2"
    >
      <Ranking
        title="Khóa học bán chạy"
        description="5 khóa có nhiều lượt bán nhất, gộp các phiên bản"
        entries={courses}
      />
      <Ranking
        title="Giảng viên nổi bật"
        description="5 giảng viên có doanh thu khóa học và đặt lịch cao nhất"
        entries={instructors}
      />
    </section>
  );
}
