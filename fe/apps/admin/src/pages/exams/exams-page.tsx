import { getExamFormError } from "@/features/exams/utils/exam-form-values";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ExamManagementList } from "@/features/exams/components/exam-management-list";
import {
  useExams,
  useDeletedExams,
  useRestoreExam,
  useDuplicateExam,
} from "@/features/exams/hooks/use-exams";
import { useExamFormats } from "@/features/exams/hooks/use-exam-formats";
import { createExamColumns } from "@/features/exams/components/exam-columns";
import { QuickCreateExamDialog } from "@/features/exams/components/quick-create-exam-dialog";
import { Button } from "@fe/components/ui/button";
import { Zap } from "lucide-react";
import { toast } from "sonner";
import type { AdminExam } from "@/features/exams/types/exam";

export default function ExamsPage() {
  const navigate = useNavigate();
  const { data, isLoading, refetch, isFetching } = useExams();
  const { data: deletedExams = [], isPending: loadingDeleted } = useDeletedExams();
  const restoreExam = useRestoreExam();
  const { data: formats = [] } = useExamFormats();
  const duplicateExam = useDuplicateExam();
  const exams = data ?? [];

  const [quickCreateOpen, setQuickCreateOpen] = useState(false);

  // examFormatId → tên định dạng để cột "Định dạng" hiện tên thay vì số ID.
  const formatNameById: Record<number, string> = {};
  for (const format of formats) formatNameById[format.id] = format.name;

  const handleDuplicate = async (exam: AdminExam) => {
    const tid = toast.loading("Đang sao chép đề thi...");
    try {
      const copy = await duplicateExam.mutateAsync(exam.id);
      toast.success(`Đã sao chép thành "${copy.title}" (bản nháp)!`, { id: tid });
      navigate(`/exams/${copy.id}`);
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  const handleRestore = async ({ id, name }: { id: number; name: string }) => {
    const tid = toast.loading("Đang khôi phục đề thi...");
    try {
      await restoreExam.mutateAsync(id);
      toast.success(`Đã khôi phục "${name}"!`, { id: tid });
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  const columns = createExamColumns({
    formatNameById,
    onDuplicate: (exam) => void handleDuplicate(exam),
    duplicatingId: duplicateExam.isPending ? duplicateExam.variables : null,
  });

  return (
    <>
      <ExamManagementList
        route="/exams"
        title="Đề thi"
        caption="Quản lý các đề thi và nội dung"
        entityName="đề thi"
        rows={exams}
        columns={columns}
        loading={isLoading}
        fetching={isFetching}
        refetch={refetch}
        deletedRows={deletedExams.map((exam) => ({ id: exam.id, name: exam.title, description: formatNameById[exam.examFormatId] ?? "#" + exam.examFormatId, deletedAt: exam.deletedAt }))}
        loadingDeleted={loadingDeleted}
        restoring={restoreExam.isPending}
        restore={(row) => void handleRestore(row)}
        titleColumn="Tiêu đề"
        descriptionColumn="Định dạng"
        extraAction={
          <Button
            variant="outline"
            size="sm"
            onClick={() => setQuickCreateOpen(true)}
            title="Tạo đề mới nhanh từ định dạng — tự sinh part, vào thẳng trang Import ZIP"
          >
            <Zap className="mr-1.5 h-4 w-4" /> Tạo nhanh
          </Button>
        }
      />
      <QuickCreateExamDialog open={quickCreateOpen} onOpenChange={setQuickCreateOpen} />
    </>
  );
}
