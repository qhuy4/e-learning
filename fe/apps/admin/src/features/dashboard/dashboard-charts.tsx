import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@fe/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@fe/components/ui/chart";
import type { DashboardStats } from "./dashboard.service";
import {
  formatCompact,
  formatCount,
  formatDate,
  formatMoney,
} from "./dashboard-format";

const revenueConfig = {
  courseRevenue: { label: "Khóa học", color: "var(--chart-1)" },
  bookingRevenue: { label: "Đặt lịch 1:1", color: "var(--chart-4)" },
  previousRevenue: { label: "Tổng kỳ trước", color: "var(--muted-foreground)" },
} satisfies ChartConfig;

const studentsConfig = {
  newStudents: { label: "Học viên mới", color: "var(--chart-4)" },
  previousStudents: { label: "Kỳ trước", color: "var(--muted-foreground)" },
} satisfies ChartConfig;

function Legend({ config }: { config: ChartConfig }) {
  return (
    <div className="mb-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
      {Object.entries(config).map(([key, item]) => (
        <span key={key} className="inline-flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-sm"
            style={{ backgroundColor: item.color }}
            aria-hidden
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}

function TrendTooltip({
  point,
  config,
  format,
}: {
  point?: DashboardStats["trend"][number];
  config: ChartConfig;
  format: (amount: number) => string;
}) {
  if (!point) return null;
  const dates =
    point.from === point.to
      ? formatDate(point.from)
      : `${formatDate(point.from, true)} – ${formatDate(point.to)}`;
  return (
    <div className="min-w-36 space-y-1.5 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg">
      <p className="font-semibold">{dates}</p>
      {Object.entries(config).map(([key, item]) => (
        <div key={key} className="flex justify-between gap-4">
          <span className="text-muted-foreground">{item.label}</span>
          <span className="font-medium tabular-nums">
            {format(Number(point[key as keyof typeof point]))}
          </span>
        </div>
      ))}
    </div>
  );
}

export function DashboardCharts({ stats }: { stats: DashboardStats }) {
  const { trend, current, period } = stats;
  const interval = period.bucketDays === 1 ? "Theo ngày" : "Theo nhóm 7 ngày";
  const sources = (["courseRevenue", "bookingRevenue"] as const).map((key) => ({
    name: revenueConfig[key].label,
    fill: revenueConfig[key].color,
    value: current[key],
  }));
  const total = current.courseRevenue + current.bookingRevenue;
  const hasRevenue = trend.some(
    (day) =>
      day.courseRevenue > 0 ||
      day.bookingRevenue > 0 ||
      day.previousRevenue > 0,
  );
  const hasStudents = trend.some(
    (day) => day.newStudents > 0 || day.previousStudents > 0,
  );

  return (
    <section
      aria-label="Biểu đồ tổng quan"
      className="grid gap-4 xl:grid-cols-3"
    >
      <Card className="min-w-0 gap-4 shadow-none xl:col-span-2">
        <CardHeader>
          <CardTitle>Doanh thu theo thời gian</CardTitle>
          <CardDescription>
            {interval} · VND · So sánh với kỳ liền trước
          </CardDescription>
        </CardHeader>
        <CardContent>
          {hasRevenue ? (
            <>
              <Legend config={revenueConfig} />
              <ChartContainer
                config={revenueConfig}
                className="h-60 w-full aspect-auto sm:h-72"
              >
                <ComposedChart
                  data={trend}
                  accessibilityLayer
                  margin={{ left: 0, right: 10 }}
                >
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="from"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={10}
                    minTickGap={22}
                    tickFormatter={(date: string) => formatDate(date, true)}
                  />
                  <YAxis
                    width={52}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatCompact}
                  />
                  <ChartTooltip
                    content={({ active, payload }) =>
                      active ? (
                        <TrendTooltip
                          point={payload?.[0]?.payload}
                          config={revenueConfig}
                          format={formatMoney}
                        />
                      ) : null
                    }
                  />
                  <Bar
                    dataKey="courseRevenue"
                    name={revenueConfig.courseRevenue.label}
                    stackId="current"
                    fill="var(--color-courseRevenue)"
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="bookingRevenue"
                    name={revenueConfig.bookingRevenue.label}
                    stackId="current"
                    fill="var(--color-bookingRevenue)"
                    maxBarSize={36}
                  />
                  <Line
                    dataKey="previousRevenue"
                    name={revenueConfig.previousRevenue.label}
                    stroke="var(--color-previousRevenue)"
                    strokeDasharray="5 4"
                    strokeWidth={2}
                    dot={trend.length === 1}
                  />
                </ComposedChart>
              </ChartContainer>
            </>
          ) : (
            <ChartEmpty>Chưa có doanh thu trong hai kỳ.</ChartEmpty>
          )}
        </CardContent>
      </Card>
      <Card className="min-w-0 gap-4 shadow-none">
        <CardHeader>
          <CardTitle>Cơ cấu doanh thu</CardTitle>
          <CardDescription>Tỷ trọng theo nguồn thu trong kỳ</CardDescription>
        </CardHeader>
        <CardContent>
          {total > 0 ? (
            <>
              <div className="relative">
                <ChartContainer
                  config={revenueConfig}
                  className="mx-auto h-40 w-full max-w-60 aspect-auto"
                >
                  <PieChart accessibilityLayer>
                    <Pie
                      data={sources.filter((source) => source.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      innerRadius="65%"
                      outerRadius="90%"
                      stroke="var(--card)"
                      strokeWidth={2}
                      paddingAngle={2}
                    />
                  </PieChart>
                </ChartContainer>
                <span
                  className="pointer-events-none absolute inset-0 grid place-items-center text-sm font-semibold tabular-nums"
                  title={formatMoney(total)}
                >
                  {formatCompact(total)} ₫
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {sources.map((source) => (
                  <div
                    key={source.name}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="inline-flex items-center gap-2 text-muted-foreground">
                      <span
                        className="size-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: source.fill }}
                        aria-hidden
                      />
                      {source.name}
                    </span>
                    <span className="text-right font-medium tabular-nums">
                      {formatMoney(source.value)}{" "}
                      <span className="text-xs text-muted-foreground">
                        ({formatCount(Math.round((source.value / total) * 100))}
                        %)
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <ChartEmpty>Chưa có nguồn thu trong kỳ này.</ChartEmpty>
          )}
        </CardContent>
      </Card>
      <Card className="min-w-0 gap-4 shadow-none xl:col-span-3">
        <CardHeader>
          <CardTitle>Tăng trưởng học viên</CardTitle>
          <CardDescription>
            {interval} · Số tài khoản học viên được tạo
          </CardDescription>
        </CardHeader>
        <CardContent>
          {hasStudents ? (
            <>
              <Legend config={studentsConfig} />
              <ChartContainer
                config={studentsConfig}
                className="h-48 w-full aspect-auto sm:h-56"
              >
                <LineChart
                  data={trend}
                  accessibilityLayer
                  margin={{ left: 0, right: 10 }}
                >
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="from"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={10}
                    minTickGap={22}
                    tickFormatter={(date: string) => formatDate(date, true)}
                  />
                  <YAxis
                    width={36}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    tickFormatter={formatCompact}
                  />
                  <ChartTooltip
                    content={({ active, payload }) =>
                      active ? (
                        <TrendTooltip
                          point={payload?.[0]?.payload}
                          config={studentsConfig}
                          format={formatCount}
                        />
                      ) : null
                    }
                  />
                  <Line
                    dataKey="newStudents"
                    name={studentsConfig.newStudents.label}
                    stroke="var(--color-newStudents)"
                    strokeWidth={2.5}
                    dot={trend.length === 1}
                  />
                  <Line
                    dataKey="previousStudents"
                    name={studentsConfig.previousStudents.label}
                    stroke="var(--color-previousStudents)"
                    strokeDasharray="5 4"
                    strokeWidth={2}
                    dot={trend.length === 1}
                  />
                </LineChart>
              </ChartContainer>
            </>
          ) : (
            <ChartEmpty>Chưa có học viên mới trong hai kỳ.</ChartEmpty>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

function ChartEmpty({ children }: { children: string }) {
  return (
    <div className="grid min-h-36 place-items-center rounded-lg border border-dashed px-4 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}
