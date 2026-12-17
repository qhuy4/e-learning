import { SortHeader } from "@fe/components/data-table/sort-header";
import { formatTableDate } from "@fe/components/data-table/table-date";
import { createColumnHelper } from "@tanstack/react-table";

import { type DataTableFeatures } from "@/components/common/data-table/data-table-features.ts";
import { Badge } from "@fe/components/ui/badge.tsx";
import {
  type CourseQuestion,
  questionStatusLabel,
  questionStatusClassName,
} from "@/features/questions/types/question";

const columnHelper = createColumnHelper<DataTableFeatures, CourseQuestion>();

export function createQuestionColumns() {
  return columnHelper.columns([
    columnHelper.accessor("content", {
      header: "Câu hỏi",
      cell: (info) => {
        const text = info.getValue() ?? "";
        return (
          <div className="text-sm max-w-[300px] truncate" title={text}>
            {text}
          </div>
        );
      },
    }),
    columnHelper.accessor("course", {
      header: "Khóa học",
      cell: (info) => {
        const course = info.getValue();
        return (
          <span className="text-sm">{course?.title ?? "—"}</span>
        );
      },
    }),
    columnHelper.accessor("user", {
      header: "Học viên",
      cell: (info) => {
        const user = info.getValue();
        return (
          <span className="text-sm">{user?.name ?? "—"}</span>
        );
      },
    }),
    columnHelper.accessor("answerCount", {
      header: "Trả lời",
      cell: (info) => (
        <Badge variant="secondary">{info.getValue() ?? 0}</Badge>
      ),
    }),
    columnHelper.accessor("status", {
      header: "Trạng thái",
      cell: (info) => {
        const status = info.getValue() as keyof typeof questionStatusLabel;
        return (
          <Badge className={questionStatusClassName[status]}>
            {questionStatusLabel[status] ?? status}
          </Badge>
        );
      },
    }),
    columnHelper.accessor("createdAt", {
      header: (info) => <SortHeader label="Ngày tạo" columnId="createdAt" info={info} />,
      cell: (info) => (
        <span className="text-sm text-muted-foreground">
          {formatTableDate(info.getValue() as Date)}
        </span>
      ),
    }),
  ]);
}
