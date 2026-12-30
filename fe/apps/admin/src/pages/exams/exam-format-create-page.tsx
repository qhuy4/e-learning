import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@fe/components/ui/button";
import { Separator } from "@fe/components/ui/separator";
import { useCreateExamFormat } from "@/features/exams/hooks/use-exam-formats";
import type { CreateExamFormatSectionDto } from "@/features/exams/types/exam";

import { ExamFormActions, ExamFormCard } from "@/features/exams/components/exam-form-layout";
import { useExamFormState } from "@/features/exams/hooks/use-exam-form-state";
import { ExamFormatFields } from "@/features/exams/components/exam-format-fields";
import { ExamFormatSectionFields } from "@/features/exams/components/exam-format-section-fields";
import {
  emptyExamFormat,
  emptyFormatSection,
  getExamFormError,
  getExamFormatPayload,
  getFormatSectionNameError,
  getFormatSectionPayload,
  validateExamFormat,
} from "@/features/exams/utils/exam-form-values";

export default function ExamFormatCreatePage() {
  const navigate = useNavigate();
  const createExamFormat = useCreateExamFormat();

  const { form, errors, setErrors, setField } = useExamFormState(emptyExamFormat);
  const [sections, setSections] = useState<CreateExamFormatSectionDto[]>([]);
  const [sectionErrors, setSectionErrors] = useState<(string | undefined)[]>([]);

  const setSectionField = <K extends keyof CreateExamFormatSectionDto>(index: number, key: K, value: CreateExamFormatSectionDto[K]) => {
    setSections((prev) => prev.map((s, i) => (i === index ? { ...s, [key]: value } : s)));
    if (key === "name") {
      setSectionErrors((prev) => prev.map((error, i) => (i === index ? undefined : error)));
    }
  };

  const addSection = () => {
    setSections((prev) => [...prev, emptyFormatSection(prev.length + 1)]);
  };

  const removeSection = (index: number) => {
    setSections((prev) =>
      prev
        .filter((_, i) => i !== index)
        .map((s, i) => ({ ...s, position: i + 1 }))
    );
    setSectionErrors((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createExamFormat.isPending) return;
    const errs = validateExamFormat(form);
    if (!form.examTypeId) errs.examTypeId = "Vui lòng chọn loại đề thi";
    const sectionValidation = sections.map((section) => getFormatSectionNameError(section.name));
    setSectionErrors(sectionValidation);
    if (Object.keys(errs).length > 0 || sectionValidation.some(Boolean)) {
      setErrors(errs);
      return;
    }

    const tid = toast.loading("Đang tạo định dạng đề thi...");
    try {
      const sectionsPayload = sections.map(getFormatSectionPayload);

      await createExamFormat.mutateAsync({
        examTypeId: Number(form.examTypeId),
        ...getExamFormatPayload(form),
        sections: sectionsPayload.length > 0 ? sectionsPayload : undefined,
      });
      toast.success("Tạo định dạng đề thi thành công!", { id: tid });
      navigate("/exam-formats");
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  return (
    <div className="p-6 mx-auto space-y-6">
      <Button variant="ghost" size="sm" onClick={() => navigate("/exam-formats")} className="-ml-2">
        <ArrowLeft className="size-4" />
        Quay lại danh sách
      </Button>

      <form onSubmit={handleSubmit} className="space-y-6">
        <ExamFormCard title="Tạo định dạng đề thi mới">
          <p className="text-sm text-muted-foreground -mt-2">Nhập thông tin để tạo định dạng đề thi mới.</p>

          <ExamFormatFields form={form} errors={errors} setField={setField} isCreating />
        </ExamFormCard>

        <ExamFormCard title="Các phần thi">
          <p className="text-sm text-muted-foreground -mt-2">Thêm các phần thi cho định dạng này.</p>

          {sections.length === 0 && (
            <p className="text-sm text-muted-foreground">Chưa có phần thi nào. Nhấn nút bên dưới để thêm.</p>
          )}

          {sections.map((section, index) => (
            <div key={index} className="rounded-lg border p-4 space-y-4 relative">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold">Phần thi #{section.position}</h4>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeSection(index)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              <ExamFormatSectionFields
                form={section}
                setField={(key, value) => setSectionField(index, key, value)}
                nameError={sectionErrors[index]}
              />
            </div>
          ))}

          <Button type="button" variant="outline" onClick={addSection} className="w-full">
            <Plus className="mr-2 h-4 w-4" />
            Thêm phần thi
          </Button>

          <Separator />

          <ExamFormActions
            onCancel={() => navigate("/exam-formats")}
            isPending={createExamFormat.isPending}
            label="Tạo định dạng đề thi"
            pendingLabel="Đang tạo..."
          />
        </ExamFormCard>
      </form>
    </div>
  );
}
