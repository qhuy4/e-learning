import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { BookOpen, CalendarDays, CircleDollarSign, ClipboardCheck, GraduationCap, Star, Users } from "lucide-react";
import { vi } from "date-fns/locale";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@fe/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@fe/components/ui/card";
import { Skeleton } from "@fe/components/ui/skeleton";
import { Calendar } from "@fe/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@fe/components/ui/popover";
import { useCourseAnalytics } from "@/features/analytics/hooks/use-analytics";
import { DATE_RANGE_OPTIONS, type DateRange } from "@/features/analytics/types/analytics";

type Lesson = { lessonId: string; title: string; totalStarted: number; completed: number; completionRate: number | null };
type Section = { id: string; title: string; lessons: Lesson[] };
type Quiz = { id: string; title: string; lessonTitle: string; passingScore: number; attempts: number; averageScore: number | null; passed: number };
type Report = {
  overview: { totalStudents: number; completionRate: number };
  engagement: { completedStudents: number; avgProgress: number };
  sections: Section[];
  quizzes: Quiz[];
  rating: { avgRating: number; totalReviews: number; distribution: { rating: number; count: number }[] };
  revenue: { periodRevenue: number; income: number; sales: number; estimated: number; undated: number; sharePct: number; trend: { date: string; revenue: number }[] };
};

const money = (amount: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);
const count = (amount: number) => new Intl.NumberFormat("vi-VN").format(amount);
const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const localDate = (value: string) => {
  if (!value) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
};
const displayDate = (value: string) => value ? value.split("-").reverse().join("/") : "Chọn ngày";

function Metric({ label, value, note, icon: Icon }: { label: string; value: string; note: string; icon: typeof Users }) {
  return <Card><CardContent className="flex items-start justify-between gap-3 p-4">
    <div><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{note}</p></div>
    <div className="rounded-lg bg-primary/10 p-2 text-primary"><Icon className="h-4 w-4" /></div>
  </CardContent></Card>;
}

export default function CourseAnalyticsPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const [range, setRange] = useState<DateRange>("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [applied, setApplied] = useState<{ from: string; to: string } | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const customReady = range !== "custom" || !!applied;
  const { data, isLoading, isError, isFetching, refetch } = useCourseAnalytics(
    customReady ? courseId : undefined, range, applied?.from, applied?.to,
  );
  const report = (data?.data ?? data) as Report | undefined;
  const lessons = (report?.sections ?? []).flatMap((section) =>
    section.lessons.map((lesson) => ({ ...lesson, sectionTitle: section.title })),
  );
  const shownLessons = showAll ? lessons : lessons.slice(0, 10);
  const distribution = new Map((report?.rating.distribution ?? []).map((r) => [r.rating, r.count]));
  const rangeValid = !!from && !!to && from <= to;

  return <div className="space-y-5 pb-8">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-xl font-bold">Phân tích khóa học</h1>
        <p className="mt-1 text-sm text-muted-foreground">Theo dõi kết quả học tập, bài kiểm tra và doanh thu của khóa học này.</p></div>
      <label className="space-y-1 text-sm">
        <span className="block text-xs text-muted-foreground">Khoảng thời gian</span>
        <select aria-label="Khoảng thời gian phân tích" className="h-10 rounded-md border bg-background px-3"
          value={range} onChange={(e) => { setRange(e.target.value as DateRange); setApplied(null); }}>
          {DATE_RANGE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
    </div>
    {range === "custom" && <div className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
      <div><p className="mb-2 text-sm font-semibold">Chọn ngày bắt đầu và kết thúc</p>
        <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
          <PopoverTrigger className="inline-flex h-10 items-center gap-3 rounded-md border bg-background px-3 text-sm hover:bg-muted">
            <CalendarDays className="h-4 w-4 text-primary" />{displayDate(from)} — {displayDate(to)}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-auto max-w-[calc(100vw-2rem)] p-3">
            <Calendar mode="range" locale={vi} captionLayout="dropdown" selected={from ? { from: localDate(from), to: localDate(to) } : undefined}
              onSelect={(selection) => { setFrom(selection?.from ? dateValue(selection.from) : ""); setTo(selection?.to ? dateValue(selection.to) : ""); }} />
            <div className="flex items-center justify-between gap-4 border-t pt-3"><span className="text-xs text-muted-foreground">{displayDate(from)} — {displayDate(to)}</span><Button size="sm" disabled={!rangeValid} onClick={() => setCalendarOpen(false)}>Xong</Button></div>
          </PopoverContent>
        </Popover>
      </div>
      <Button disabled={!rangeValid} onClick={() => setApplied({ from, to })}>Xem phân tích</Button>
      {applied && <span className="text-xs text-muted-foreground">Đang xem: {displayDate(applied.from)} — {displayDate(applied.to)} · Bao gồm cả hai ngày</span>}
    </div>}
    <p className="text-xs text-muted-foreground">Chỉ số học viên, tiến độ, bài học và đánh giá được tính toàn thời gian. Doanh thu và lượt làm quiz áp dụng theo khoảng thời gian đã chọn.{isFetching ? " Đang cập nhật…" : ""}</p>
    {!customReady ? <p className="rounded-lg border p-6 text-sm text-muted-foreground">Chọn khoảng ngày và nhấn Xem phân tích.</p>
    : isLoading ? <div className="grid gap-3 md:grid-cols-4">{[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-28" />)}</div>
    : isError || !report ? <div role="alert" className="rounded-lg border border-destructive/30 p-5 text-sm">Không thể tải phân tích khóa học. <button className="underline" onClick={() => refetch()}>Thử lại</button></div>
    : <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Học viên ghi danh" value={count(report.overview.totalStudents)} note="Đang học và đã hoàn thành" icon={Users} />
        <Metric label="Đã hoàn thành" value={count(report.engagement.completedStudents)} note={`${report.overview.completionRate}% học viên ghi danh`} icon={GraduationCap} />
        <Metric label="Tiến độ trung bình" value={`${report.engagement.avgProgress}%`} note="Trên các học viên ghi danh" icon={BookOpen} />
        <Metric label="Đánh giá trung bình" value={report.rating.totalReviews ? `${report.rating.avgRating} / 5` : "—"} note={`${count(report.rating.totalReviews)} đánh giá`} icon={Star} />
      </div>

      <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><BookOpen className="h-4 w-4" />Tiến độ theo bài học</CardTitle>
        <p className="text-xs text-muted-foreground">Tỷ lệ hoàn thành tính trên số học viên đã bắt đầu từng bài.</p></CardHeader><CardContent>
        {lessons.length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
          <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="pb-3 font-medium">Bài học</th><th className="pb-3 text-right font-medium">Đã bắt đầu</th><th className="pb-3 text-right font-medium">Hoàn thành</th><th className="pb-3 text-right font-medium">Tỷ lệ</th></tr></thead>
          <tbody>{shownLessons.map((lesson) => <tr key={lesson.lessonId} className="border-b last:border-0"><td className="py-3"><div className="font-medium">{lesson.title}</div><div className="text-xs text-muted-foreground">{lesson.sectionTitle}</div></td><td className="text-right">{count(lesson.totalStarted)}</td><td className="text-right">{count(lesson.completed)}</td><td className="text-right">{lesson.completionRate === null ? "—" : `${lesson.completionRate}%`}</td></tr>)}</tbody>
        </table>{lessons.length > 10 && <Button variant="ghost" size="sm" className="mt-3" onClick={() => setShowAll(!showAll)}>{showAll ? "Thu gọn" : `Xem tất cả ${lessons.length} bài học`}</Button>}</div>
        : <p className="py-6 text-center text-sm text-muted-foreground">Khóa học chưa có bài học.</p>}
      </CardContent></Card>

      <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><ClipboardCheck className="h-4 w-4" />Kết quả quiz</CardTitle>
        <p className="text-xs text-muted-foreground">Chỉ tính các lượt đã nộp trong khoảng thời gian đã chọn. Tỷ lệ đạt tính theo lượt làm.</p></CardHeader><CardContent>
        {report.quizzes.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm">
          <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="pb-3 font-medium">Quiz</th><th className="pb-3 text-right font-medium">Lượt nộp</th><th className="pb-3 text-right font-medium">Điểm trung bình</th><th className="pb-3 text-right font-medium">Điểm đạt</th><th className="pb-3 text-right font-medium">Tỷ lệ đạt</th></tr></thead>
          <tbody>{report.quizzes.map((quiz, index) => <tr key={`${quiz.id}-${index}`} className="border-b last:border-0"><td className="py-3"><div className="font-medium">{quiz.title}</div><div className="text-xs text-muted-foreground">{quiz.lessonTitle}</div></td><td className="text-right">{count(quiz.attempts)}</td><td className="text-right">{quiz.averageScore === null ? "—" : quiz.averageScore}</td><td className="text-right">{quiz.passingScore}</td><td className="text-right">{quiz.attempts ? `${Math.round(quiz.passed / quiz.attempts * 1000) / 10}%` : "—"}</td></tr>)}</tbody>
        </table><Button variant="link" className="mt-3 px-0" onClick={() => navigate(`/courses/${courseId}/students`)}>Xem học viên và lịch sử làm bài</Button></div>
        : <p className="py-6 text-center text-sm text-muted-foreground">Khóa học chưa có quiz.</p>}
      </CardContent></Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Star className="h-4 w-4" />Đánh giá của học viên</CardTitle></CardHeader><CardContent>
          {report.rating.totalReviews ? <div className="space-y-3"><p className="text-2xl font-bold">{report.rating.avgRating} / 5 <span className="text-sm font-normal text-muted-foreground">· {report.rating.totalReviews} đánh giá</span></p>
            {[5, 4, 3, 2, 1].map((star) => { const n = distribution.get(star) ?? 0; return <div key={star} className="flex items-center gap-3 text-sm"><span className="w-12">{star} sao</span><div className="h-2 flex-1 rounded-full bg-muted"><div className="h-2 rounded-full bg-amber-400" style={{ width: `${n / report.rating.totalReviews * 100}%` }} /></div><span className="w-6 text-right">{n}</span></div>; })}
            <Button variant="link" className="px-0" onClick={() => navigate(`/courses/${courseId}/reviews`)}>Xem đánh giá</Button></div>
            : <p className="py-6 text-center text-sm text-muted-foreground">Chưa có đánh giá nào.</p>}
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><CircleDollarSign className="h-4 w-4" />Doanh thu trong kỳ</CardTitle>
          <p className="text-xs text-muted-foreground">Đơn hàng đã thanh toán, sau giảm giá.</p></CardHeader><CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3"><div><p className="text-xs text-muted-foreground">Doanh thu</p><p className="mt-1 text-lg font-bold">{money(report.revenue.periodRevenue)}</p></div>
          <div><p className="text-xs text-muted-foreground">Thu nhập giảng viên</p><p className="mt-1 text-lg font-bold">{money(report.revenue.income)}</p></div></div>
          <p className="text-xs text-muted-foreground">{report.revenue.sales} lượt mua.{report.revenue.estimated > 0 ? ` ${report.revenue.estimated} lượt được ước tính theo tỷ lệ chia hiện tại ${report.revenue.sharePct}% do chưa có bản ghi phân chia.` : ""}</p>
          {report.revenue.undated > 0 && <p className="text-xs text-muted-foreground">{report.revenue.undated} lượt mua thiếu ngày thanh toán và ngày tạo: được tính trong tổng toàn thời gian nhưng không có trên biểu đồ.</p>}
          {report.revenue.trend.length ? <div className="h-40"><ResponsiveContainer width="100%" height="100%"><BarChart data={report.revenue.trend}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v: string) => v.slice(5)} /><YAxis tick={{ fontSize: 10 }} width={55} /><Tooltip formatter={(value) => money(Number(value))} /><Bar dataKey="revenue" name="Doanh thu" fill="var(--chart-1)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
            : <p className="py-4 text-center text-sm text-muted-foreground">Chưa có giao dịch có ngày để hiển thị trên biểu đồ.</p>}
        </CardContent></Card>
      </div>
    </>}
  </div>;
}
