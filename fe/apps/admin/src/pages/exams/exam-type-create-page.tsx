import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@fe/components/ui/button";
import { Separator } from "@fe/components/ui/separator";
import { useCreateExamType } from "@/features/exams/hooks/use-exam-types";

import { ExamFormActions, ExamFormCard } from "@/features/exams/components/exam-form-layout";
import { useExamFormState } from "@/features/exams/hooks/use-exam-form-state";
import { ExamTypeFields } from "@/features/exams/components/exam-type-fields";
import { getExamFormError } from "@/features/exams/utils/exam-form-values";

export default function ExamTypeCreatePage() {
  const navigate = useNavigate();
  const createExamType = useCreateExamType();

  const { form, errors, setErrors, setField } = useExamFormState({
    name: "",
    description: "",
  });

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

    const tid = toast.loading("Đang tạo loại đề thi...");
    try {
      await createExamType.mutateAsync({
        name: form.name.trim(),
        description: form.description.trim() || undefined,
      });
      toast.success("Tạo loại đề thi thành công!", { id: tid });
      navigate("/exam-types");
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  return (
    <div className="p-6 mx-auto space-y-6">
      <Button variant="ghost" size="sm" onClick={() => navigate("/exam-types")} className="-ml-2">
        <ArrowLeft className="size-4" />
        Quay lại danh sách
      </Button>

      <ExamFormCard title="Tạo loại đề thi mới">
        <p className="text-sm text-muted-foreground -mt-2">Nhập thông tin để tạo loại đề thi mới.</p>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <ExamTypeFields form={form} errors={errors} setField={setField} />

          <Separator />

          <ExamFormActions
            onCancel={() => navigate("/exam-types")}
            isPending={createExamType.isPending}
            label="Tạo loại đề thi"
            pendingLabel="Đang tạo..."
          />
        </form>
      </ExamFormCard>
    </div>
  );
}
