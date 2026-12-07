import { useState } from "react";
import { vi } from "date-fns/locale";
import { CalendarDays } from "lucide-react";
import type { DateRange as CalendarSelection } from "react-day-picker";
import { Button } from "@fe/components/ui/button";
import { Calendar } from "@fe/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@fe/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@fe/components/ui/select";

const periods = [
  { value: "30", label: "30 ngày gần đây" },
  { value: "7", label: "7 ngày gần đây" },
  { value: "90", label: "90 ngày gần đây" },
  { value: "all-time", label: "Toàn thời gian" },
  { value: "custom", label: "Khoảng ngày tùy chọn" },
];

export type StatisticsRange = { from?: string; to?: string };

export function recentDates(days: number): StatisticsRange {
  const to = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());
  const start = new Date(to + "T00:00:00Z");
  start.setUTCDate(start.getUTCDate() - days + 1);
  return { from: start.toISOString().slice(0, 10), to };
}

const displayDate = (value?: string) =>
  value ? value.split("-").reverse().join("/") : "";
const toDate = (value?: string) =>
  value ? new Date(value + "T12:00:00") : undefined;
const toDateString = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

export function StatisticsRangeFilter({
  range,
  onChange,
  maxDays,
}: {
  range: StatisticsRange;
  onChange: (value: StatisticsRange) => void;
  maxDays?: number;
}) {
  const [period, setPeriod] = useState("30");
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<CalendarSelection>();
  const availablePeriods = maxDays
    ? periods.map((item) => item.value === "all-time" ? { value: "365", label: "365 ngày gần đây" } : item)
    : periods;
  const selectedPeriod =
    availablePeriods.find(({ value }) => value === period)?.label ?? availablePeriods[0].label;
  const from = range.from && displayDate(range.from);
  const to = range.to && displayDate(range.to);
  const appliedLabel = from && to ? from + " – " + to : "Toàn thời gian";
  const selectedDays = selection?.from && selection.to
    ? (Date.parse(toDateString(selection.to)) - Date.parse(toDateString(selection.from))) / 86_400_000 + 1
    : 0;
  const exceedsLimit = maxDays !== undefined && selectedDays > maxDays;
  const today = toDate(recentDates(1).to)!;

  const applySelection = () => {
    if (!selection?.from || !selection.to || exceedsLimit) return;
    onChange({
      from: toDateString(selection.from),
      to: toDateString(selection.to),
    });
    setOpen(false);
  };

  return (
    <section
      aria-label="Khoảng thời gian thống kê"
      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4 sm:p-5"
    >
      <div className="flex items-center gap-3">
        <span className="blog-studio-icon grid size-10 shrink-0 place-items-center rounded-lg">
          <CalendarDays className="size-5" aria-hidden />
        </span>
        <div>
          <p className="text-sm font-semibold">Khoảng thời gian</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{appliedLabel}</p>
        </div>
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        <Select
          value={period}
          onValueChange={(value) => {
            setPeriod(value);
            if (value === "custom") {
              const start = toDate(range.from);
              setSelection(
                start ? { from: start, to: toDate(range.to) } : undefined,
              );
              setOpen(true);
            } else {
              setOpen(false);
              onChange(value === "all-time" ? {} : recentDates(Number(value)));
            }
          }}
        >
          <SelectTrigger
            aria-label="Khoảng thời gian"
            className="blog-studio-select h-9 min-w-[12rem]"
          >
            <SelectValue>{selectedPeriod}</SelectValue>
          </SelectTrigger>
          <SelectContent align="end" alignItemWithTrigger={false}>
            {availablePeriods.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {period === "custom" && (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="blog-studio-button--outline"
                />
              }
            >
              <CalendarDays className="size-4" aria-hidden />{" "}
              {from && to ? appliedLabel : "Chọn ngày"}
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="blog-studio-menu w-auto max-w-[calc(100vw-1.5rem)] overflow-auto p-3"
            >
              <p className="px-2 font-semibold">
                Chọn ngày bắt đầu và kết thúc
              </p>
              <Calendar
                locale={vi}
                captionLayout="dropdown"
                mode="range"
                defaultMonth={selection?.from}
                selected={selection}
                onSelect={setSelection}
                disabled={{ after: today }}
                endMonth={today}
              />
              {exceedsLimit && (
                <p role="alert" className="px-2 pb-2 text-sm text-destructive">
                  Vui lòng chọn tối đa {maxDays} ngày.
                </p>
              )}
              <div className="flex items-center justify-between gap-3 border-t pt-3">
                <span
                  aria-live="polite"
                  className="text-xs text-muted-foreground"
                >
                  {selection?.from
                    ? displayDate(toDateString(selection.from))
                    : "Ngày bắt đầu"}
                  {" – "}
                  {selection?.to
                    ? displayDate(toDateString(selection.to))
                    : "Ngày kết thúc"}
                </span>
                <Button
                  className="bg-[var(--blog-action)] text-[var(--blog-on-action)] hover:bg-[var(--blog-action-hover)]"
                  size="sm"
                  disabled={!selection?.from || !selection.to || exceedsLimit}
                  onClick={applySelection}
                >
                  Áp dụng
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        )}
      </div>
    </section>
  );
}
