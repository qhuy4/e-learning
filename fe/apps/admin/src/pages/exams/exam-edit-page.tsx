import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, FileSpreadsheet, Layers } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@fe/components/ui/button";
import { useExam, useUpdateExam } from "@/features/exams/hooks/use-exams";
import { useExamFormat, useExamFormatSections } from "@/features/exams/hooks/use-exam-formats";

import { ExamFormActions, ExamFormCard, ExamFormSkeleton } from "@/features/exams/components/exam-form-layout";
import { useExamFormState } from "@/features/exams/hooks/use-exam-form-state";
import { ExamDescription, ExamFields } from "@/features/exams/components/exam-fields";
import { getExamDetailsPayload, getExamFormError } from "@/features/exams/utils/exam-form-values";

export default function ExamEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: exam, isLoading } = useExam(Number(id));
  const { data: format } = useExamFormat(exam?.examFormatId ?? 0);
  const { data: formatSections = [] } = useExamFormatSections(exam?.examFormatId ?? 0);
  const updateExam = useUpdateExam();

  const { form, setForm, errors, setErrors, setField } = useExamFormState({
    title: "",
    description: "",
    isPremium: false,
    durationSeconds: "" as number | "",
  });

  useEffect(() => {
    if (exam) {
      setForm({
        title: exam.title,
        description: exam.description ?? "",
        isPremium: exam.isPremium,
        durationSeconds: exam.durationSeconds ?? "",
      });
    }
  }, [exam, setForm]);

  const validate = () => {
    const errs: Record<string, string> = {};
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

    const tid = toast.loading("Đang cập nhật đề thi...");
    try {
      await updateExam.mutateAsync({
        id: Number(id),
        data: getExamDetailsPayload(form),
      });
      toast.success("Cập nhật đề thi thành công!", { id: tid });
      navigate(`/exams/${id}`);
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  if (isLoading) return <ExamFormSkeleton rows={4} />;

  if (!exam) {
    return (
      <div className="p-6">
        <p>Không tìm thấy đề thi</p>
      </div>
    );
  }

  return (
    <div className="p-6 mx-auto space-y-6">
      <Button variant="ghost" size="sm" onClick={() => navigate(`/exams/${id}`)} className="-ml-2">
        <ArrowLeft className="size-4" />
        Quay lại chi tiết
      </Button>

      <ExamFormCard title="Chỉnh sửa đề thi">
        <p className="text-sm text-muted-foreground -mt-2">
          Cập nhật thông tin đề thi <span className="font-medium">{exam.title}</span>.
        </p>

        {/* Định dạng + cấu trúc đề (read-only) — để admin biết đề thuộc định dạng nào. */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2 rounded-lg border bg-muted/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-sm font-semibold">
                <FileSpreadsheet className="h-4 w-4 text-primary" />
                Định dạng đề thi
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/exam-formats/${exam.examFormatId}`)}
              >
                Xem định dạng
              </Button>
            </div>
            <p className="font-medium">
              {format?.name ?? `Định dạng #${exam.examFormatId}`}
              {format?.version ? ` (${format.version})` : ""}
            </p>
            {format?.description && (
              <p className="text-sm text-muted-foreground">{format.description}</p>
            )}
            {formatSections.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {formatSections.map((s) => (
                  <span
                    key={s.id}
                    className="inline-flex items-center rounded-full border border-border bg-background px-2 py-0.5 text-xs text-muted-foreground"
                  >
                    {s.name}
                    {s.questionCount ? ` · ${s.questionCount} câu` : ""}
                  </span>
                ))}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Định dạng được chọn lúc tạo đề và cố định — nó quyết định cấu trúc các phần.
              Muốn đề theo định dạng khác hãy tạo đề mới.
            </p>
          </div>

          <div className="space-y-2 rounded-lg border bg-muted/40 p-4">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <Layers className="h-4 w-4 text-primary" />
              Cấu trúc đề thi
            </span>
            <p className="text-sm text-muted-foreground">
              {exam.sections?.length ?? 0} phần thi ·{" "}
              {(exam.sections ?? []).reduce((sum, s) => sum + (s.questionCount ?? 0), 0)} câu hỏi
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(exam.sections ?? []).map((s) => (
                <span
                  key={s.id}
                  className="inline-flex items-center rounded-full border border-border bg-background px-2 py-0.5 text-xs text-muted-foreground"
                  title={s.description ?? undefined}
                >
                  {s.name}
                  {s.questionCount ? ` · ${s.questionCount} câu` : ""}
                </span>
              ))}
            </div>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ExamFields form={form} errors={errors} setField={setField} />
          </div>

          <ExamDescription form={form} setField={setField} />

          <ExamFormActions
            onCancel={() => navigate(`/exams/${id}`)}
            isPending={updateExam.isPending}
            label="Cập nhật"
            pendingLabel="Đang lưu..."
          />
        </form>
      </ExamFormCard>
    </div>
  );
}
