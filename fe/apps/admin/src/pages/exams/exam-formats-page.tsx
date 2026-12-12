import { getExamFormError } from "@/features/exams/utils/exam-form-values";
import { ExamManagementList } from "@/features/exams/components/exam-management-list";
import {
  useExamFormats,
  useDeletedExamFormats,
  useRestoreExamFormat,
} from "@/features/exams/hooks/use-exam-formats";
import { createExamFormatColumns } from "@/features/exams/components/exam-format-columns";
import { toast } from "sonner";

export default function ExamFormatsPage() {
  const { data, isLoading, refetch, isFetching } = useExamFormats();
  const { data: deletedFormats = [], isPending: loadingDeleted } = useDeletedExamFormats();
  const restoreExamFormat = useRestoreExamFormat();
  const examFormats = data ?? [];
  const columns = createExamFormatColumns();


  const handleRestore = async (formatId: number, name: string) => {
    const tid = toast.loading("Đang khôi phục định dạng đề thi...");
    try {
      await restoreExamFormat.mutateAsync(formatId);
      toast.success(
        `Đã khôi phục "${name}" — các đề thi thuộc định dạng này đã hiển thị lại!`,
        { id: tid },
      );
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  return (
    <ExamManagementList
      route="/exam-formats"
      title="Định dạng đề thi"
      caption="Quản lý các định dạng đề thi và phần thi"
      entityName="định dạng đề thi"
      rows={examFormats}
      columns={columns}
      loading={isLoading}
      fetching={isFetching}
      refetch={refetch}
      deletedRows={deletedFormats}
      loadingDeleted={loadingDeleted}
      restoring={restoreExamFormat.isPending}
      restore={(row) => void handleRestore(row.id, row.name)}
    />
  );
}
