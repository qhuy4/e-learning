import { getExamFormError } from "@/features/exams/utils/exam-form-values";
import { ExamManagementList } from "@/features/exams/components/exam-management-list";
import {
  useExamTypes,
  useDeletedExamTypes,
  useRestoreExamType,
} from "@/features/exams/hooks/use-exam-types";
import { createExamTypeColumns } from "@/features/exams/components/exam-type-columns";
import { toast } from "sonner";

export default function ExamTypesPage() {
  const { data, isLoading, refetch, isFetching } = useExamTypes();
  const { data: deletedTypes = [], isPending: loadingDeleted } = useDeletedExamTypes();
  const restoreExamType = useRestoreExamType();
  const examTypes = data ?? [];
  const columns = createExamTypeColumns();


  const handleRestore = async (typeId: number, name: string) => {
    const tid = toast.loading("Đang khôi phục loại đề thi...");
    try {
      await restoreExamType.mutateAsync(typeId);
      toast.success(
        `Đã khôi phục "${name}" — các đề thi thuộc loại này đã hiển thị lại!`,
        { id: tid },
      );
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  return (
    <ExamManagementList
      route="/exam-types"
      title="Loại đề thi"
      caption="Quản lý các loại đề thi (TOEIC, IELTS...)"
      entityName="loại đề thi"
      rows={examTypes}
      columns={columns}
      loading={isLoading}
      fetching={isFetching}
      refetch={refetch}
      deletedRows={deletedTypes}
      loadingDeleted={loadingDeleted}
      restoring={restoreExamType.isPending}
      restore={(row) => void handleRestore(row.id, row.name)}
    />
  );
}
