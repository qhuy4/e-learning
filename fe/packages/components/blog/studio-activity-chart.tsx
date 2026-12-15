import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "../ui/chart";
import type { BlogActivity, BlogStats } from "./model";

const chartConfig = {
  created: { label: "Bài viết mới", color: "var(--blog-action)" },
  published: {
    label: "Xuất bản lần đầu",
    color: "var(--blog-chart-published)",
  },
} satisfies ChartConfig;

const bucketLabels: Record<BlogStats["period"]["granularity"], string> = {
  day: "Theo ngày",
  week: "Theo tuần",
  month: "Theo tháng",
  year: "Theo năm",
};

export function formatBlogDate(date: string) {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function axisDate(
  date: string,
  granularity: BlogStats["period"]["granularity"],
) {
  const [year, month, day] = date.split("-");
  if (granularity === "year") return year;
  if (granularity === "month") return `${month}/${year.slice(-2)}`;
  return `${day}/${month}`;
}

export function BlogActivityChart({
  activity,
  granularity,
}: Pick<BlogStats, "activity"> & Pick<BlogStats["period"], "granularity">) {
  const hasActivity = activity.some(
    ({ created, published }) => created > 0 || published > 0,
  );
  return (
    <section
      className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5"
      aria-label="Biểu đồ bài viết mới và bài xuất bản"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold">Hoạt động xuất bản</h3>
        <span className="text-xs font-medium text-muted-foreground">
          {bucketLabels[granularity]}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
        {Object.entries(chartConfig).map(([key, { label, color }]) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2.5 rounded-sm"
              style={{ backgroundColor: color }}
            />
            {label}
          </span>
        ))}
      </div>
      {hasActivity ? (
        <ChartContainer
          config={chartConfig}
          className="mt-4 h-[17rem] w-full aspect-auto"
          initialDimension={{ width: 540, height: 272 }}
        >
          <BarChart
            accessibilityLayer
            data={activity}
            margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            barGap={3}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={9}
              minTickGap={24}
              tickFormatter={(date: string) => axisDate(date, granularity)}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={32}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  labelFormatter={(_, entries) => {
                    const point = entries[0]?.payload as
                      BlogActivity | undefined;
                    if (!point) return null;
                    const from = formatBlogDate(point.date);
                    return point.date === point.endDate
                      ? from
                      : `${from} – ${formatBlogDate(point.endDate)}`;
                  }}
                />
              }
            />
            <Bar
              dataKey="created"
              fill="var(--color-created)"
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
            />
            <Bar
              dataKey="published"
              fill="var(--color-published)"
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
            />
          </BarChart>
        </ChartContainer>
      ) : (
        <p className="mt-4 grid min-h-52 place-items-center rounded-xl border border-dashed px-4 text-center text-sm text-muted-foreground">
          Chưa có bài viết mới hoặc bài xuất bản trong khoảng đã chọn.
        </p>
      )}
    </section>
  );
}
