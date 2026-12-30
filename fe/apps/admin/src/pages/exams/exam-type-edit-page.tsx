import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@fe/components/ui/button";
import { Separator } from "@fe/components/ui/separator";
import { useExamType, useUpdateExamType } from "@/features/exams/hooks/use-exam-types";

import { ExamFormActions, ExamFormCard, ExamFormSkeleton } from "@/features/exams/components/exam-form-layout";
import { useExamFormState } from "@/features/exams/hooks/use-exam-form-state";
import { ExamTypeFields } from "@/features/exams/components/exam-type-fields";
import { getExamFormError } from "@/features/exams/utils/exam-form-values";

export default function ExamTypeEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: examType, isLoading } = useExamType(Number(id));
  const updateExamType = useUpdateExamType();

  const { form, setForm, errors, setErrors, setField } = useExamFormState({
    name: "",
    description: "",
  });

  useEffect(() => {
    if (examType) {
      setForm({
        name: examType.name,
        description: examType.description ?? "",
      });
    }
  }, [examType, setForm]);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = "Tên loại đề thi không được để trống";
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const tid = toast.loading("Đang cập nhật loại đề thi...");
    try {
      await updateExamType.mutateAsync({
        id: Number(id),
        data: {
          name: form.name.trim(),
          description: form.description.trim() || undefined,
        },
      });
      toast.success("Cập nhật loại đề thi thành công!", { id: tid });
      navigate(`/exam-types/${id}`);
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  if (isLoading) return <ExamFormSkeleton rows={3} />;

  if (!examType) {
    return (
      <div className="p-6">
        <p>Không tìm thấy loại đề thi</p>
      </div>
    );
  }

  return (
    <div className="p-6 mx-auto space-y-6">
      <Button variant="ghost" size="sm" onClick={() => navigate(`/exam-types/${id}`)} className="-ml-2">
        <ArrowLeft className="size-4" />
        Quay lại chi tiết
      </Button>

      <ExamFormCard title="Chỉnh sửa loại đề thi">
        <p className="text-sm text-muted-foreground -mt-2">
          Cập nhật thông tin loại đề thi <span className="font-medium">{examType.name}</span>.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <ExamTypeFields form={form} errors={errors} setField={setField} />

          <Separator />

          <ExamFormActions
            onCancel={() => navigate(`/exam-types/${id}`)}
            isPending={updateExamType.isPending}
            label="Cập nhật"
            pendingLabel="Đang lưu..."
          />
        </form>
      </ExamFormCard>
    </div>
  );
}
