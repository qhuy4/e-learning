import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { useInstructorQuestions } from "@/features/qa/hook/use-qa";
import { createQuestionColumns } from "@/features/qa/columns/qa-columns";
import { DataTable } from "@/components/common/data-table/data-table";
import { useGetCourses } from "@/features/courses/hook/use-courses";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@fe/components/ui/select";

const STATUS_OPTIONS = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "1", label: "Mở" },
  { value: "2", label: "Đã khóa" },
  { value: "0", label: "Đã ẩn" },
];

const ANSWER_OPTIONS = [
  { value: "all", label: "Tất cả phản hồi" },
  { value: "answered", label: "Đã trả lời" },
  { value: "unanswered", label: "Chưa trả lời" },
] as const;

export default function QuestionsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const courseId = searchParams.get("courseId") || "all";
  const requestedStatus = searchParams.get("status");
  const status = STATUS_OPTIONS.some((option) => option.value === requestedStatus) ? requestedStatus! : "all";
  const requestedAnswerState = searchParams.get("answerState");
  const answerState = requestedAnswerState === "answered" || requestedAnswerState === "unanswered" ? requestedAnswerState : "all";
  const { data: courseResponse } = useGetCourses({ page: 1, limit: 100 });
  const courses: { id: number | string; title: string }[] = courseResponse?.data ?? [];
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data, isLoading, isFetching, isError, refetch } = useInstructorQuestions({
    page,
    limit: pageSize,
    keyword: keyword || undefined,
    status: status !== "all" ? Number(status) : undefined,
    courseId: Number(courseId) || undefined,
    answerState: answerState !== "all" ? answerState : undefined,
  });

  const questions = data?.data ?? [];
  const meta = data?.meta;

  const columns = createQuestionColumns();
  const courseLabel = courses.find((course) => String(course.id) === courseId)?.title
    ?? (courseId === "all" ? "Tất cả khóa học" : `Khóa học #${courseId}`);

  const updateFilter = (key: string, value: string) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value === "all") next.delete(key);
      else next.set(key, value);
      return next;
    }, { replace: true });
    setPage(1);
  };

  return (
    <div className="space-y-6 mx-auto p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Hỏi đáp chung của khóa học</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Xem và trả lời câu hỏi của học viên theo khóa học bạn phụ trách.
        </p>
      </div>

      <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,20rem)_minmax(0,10rem)_minmax(0,12rem)]">
        <div className="min-w-0 sm:col-span-2 lg:col-span-1">
          <Select value={courseId} onValueChange={(value) => updateFilter("courseId", value)}>
            <SelectTrigger aria-label="Lọc theo khóa học" title={courseLabel} className="h-9 w-full min-w-0 overflow-hidden">
              <span className="min-w-0 flex-1 truncate text-left">{courseLabel}</span>
            </SelectTrigger>
            <SelectContent align="start" alignItemWithTrigger={false} className="max-w-[calc(100vw-2rem)]">
              <SelectItem value="all">Tất cả khóa học</SelectItem>
              {courses.map((course) => (
                <SelectItem key={course.id} value={String(course.id)} className="[&>:first-child]:min-w-0 [&>:first-child]:shrink">
                  <span className="whitespace-normal [overflow-wrap:anywhere]">{course.title}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Select
          value={status}
          onValueChange={(value) => updateFilter("status", value)}
        >
          <SelectTrigger aria-label="Lọc theo trạng thái" className="h-9 w-full">
            {STATUS_OPTIONS.find((option) => option.value === status)?.label}
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={answerState} onValueChange={(value) => updateFilter("answerState", value)}>
          <SelectTrigger aria-label="Lọc theo phản hồi của chủ khóa" className="h-9 w-full">
            {ANSWER_OPTIONS.find((option) => option.value === answerState)?.label}
          </SelectTrigger>
          <SelectContent>
            {ANSWER_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={questions}
        page={page}
        pageSize={pageSize}
        totalPages={meta?.totalPages ?? 1}
        onPageChange={setPage}
        loading={isLoading}
        refetch={refetch}
        isFetching={isFetching}
        search={keyword}
        onSearchChange={(v) => {
          setKeyword(v);
          setPage(1);
        }}
        onPageSizeChange={(v) => {
          setPageSize(v);
          setPage(1);
        }}
        onRowClick={(row) => navigate({ pathname: `/qa/${row.id}`, search: searchParams.toString() })}
        text={{
          searchPlaceholder: "Tìm kiếm câu hỏi...",
          noResults: isError ? "Không tải được câu hỏi. Hãy thử tải lại." : "Chưa có câu hỏi nào.",
          pageOf: (p, tp) => `Trang ${p} / ${tp || 1}`,
          previous: "Trước",
          next: "Sau",
        }}
      />
    </div>
  );
}
