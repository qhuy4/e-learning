import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@fe/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@fe/components/ui/select";
import { useCreateExam } from "@/features/exams/hooks/use-exams";
import { useExamFormats } from "@/features/exams/hooks/use-exam-formats";
import { useExamTypes } from "@/features/exams/hooks/use-exam-types";

import { ExamFormActions, ExamFormCard } from "@/features/exams/components/exam-form-layout";
import { useExamFormState } from "@/features/exams/hooks/use-exam-form-state";
import { ExamDescription, ExamFields } from "@/features/exams/components/exam-fields";
import { getExamDetailsPayload, getExamFormError } from "@/features/exams/utils/exam-form-values";

export default function ExamCreatePage() {
  const navigate = useNavigate();
  const createExam = useCreateExam();
  const { data: examTypes = [] } = useExamTypes();
  const { data: examFormats = [] } = useExamFormats();

  const { form, errors, setErrors, setField } = useExamFormState({
    examTypeId: "",
    examFormatId: "",
    title: "",
    description: "",
    isPremium: false,
    durationSeconds: "" as number | "",
  });

  // Loại đề (TOEIC/IELTS/...) lọc định dạng tương ứng — bắt buộc chọn để
  // template ZIP import sinh đúng cấu trúc phần thi.
  const filteredFormats = form.examTypeId
    ? examFormats.filter((ef) => String(ef.examTypeId) === form.examTypeId)
    : examFormats;

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.examTypeId) errs.examTypeId = "Vui lòng chọn loại đề thi";
    if (!form.examFormatId) errs.examFormatId = "Vui lòng chọn định dạng đề thi";
    if (!form.title.trim()) errs.title = "Tiêu đề không được để trống";
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const tid = toast.loading("Đang tạo đề thi...");
    try {
      const created = await createExam.mutateAsync({
        examFormatId: Number(form.examFormatId),
        ...getExamDetailsPayload(form),
      });
      toast.success("Tạo đề thi thành công! Chuyển sang trang import gói ZIP.", { id: tid });
      // Sang thẳng trang import ZIP (template sinh theo format của đề vừa tạo);
      // builder vẫn mở được từ thanh điều hướng / nút quay lại.
      navigate(created?.id ? `/exams/${created.id}/import-package` : "/exams");
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  return (
    <div className="p-6 mx-auto space-y-6">
      <Button variant="ghost" size="sm" onClick={() => navigate("/exams")} className="-ml-2">
        <ArrowLeft className="size-4" />
        Quay lại danh sách
      </Button>

      <ExamFormCard title="Tạo đề thi mới">
        <p className="text-sm text-muted-foreground -mt-2">Nhập thông tin để tạo đề thi mới.</p>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">
                Loại đề thi <span className="text-destructive">*</span>
              </label>
              <Select
                value={form.examTypeId}
                items={examTypes.map((et) => ({ value: String(et.id), label: et.name }))}
                onValueChange={(v) => {
                  setField("examTypeId", v ?? "");
                  // Đổi loại đề → bỏ định dạng cũ (không còn hợp lệ).
                  setField("examFormatId", "");
                }}
              >
                <SelectTrigger aria-invalid={!!errors.examTypeId}>
                  <SelectValue placeholder="Chọn loại đề thi (TOEIC, IELTS...)" />
                </SelectTrigger>
                <SelectContent>
                  {examTypes.map((et) => (
                    <SelectItem key={et.id} value={String(et.id)}>
                      {et.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.examTypeId && <p className="text-xs text-destructive">{errors.examTypeId}</p>}
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">
                Định dạng đề thi <span className="text-destructive">*</span>
              </label>
              <Select
                value={form.examFormatId}
                items={filteredFormats.map((ef) => ({ value: String(ef.id), label: ef.name }))}
                onValueChange={(v) => setField("examFormatId", v ?? "")}
                disabled={!form.examTypeId}
              >
                <SelectTrigger aria-invalid={!!errors.examFormatId}>
                  <SelectValue
                    placeholder={
                      form.examTypeId
                        ? "Chọn định dạng đề thi"
                        : "Chọn loại đề thi trước"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {filteredFormats.map((ef) => (
                    <SelectItem key={ef.id} value={String(ef.id)}>
                      {ef.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.examFormatId && <p className="text-xs text-destructive">{errors.examFormatId}</p>}
            </div>

            <ExamFields form={form} errors={errors} setField={setField} />
          </div>

          <ExamDescription form={form} setField={setField} />

          <ExamFormActions
            onCancel={() => navigate("/exams")}
            isPending={createExam.isPending}
            label="Tạo đề thi"
            pendingLabel="Đang tạo..."
            variant="default"
          />
        </form>
      </ExamFormCard>
    </div>
  );
}
