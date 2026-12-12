import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@fe/components/ui/button";
import { Separator } from "@fe/components/ui/separator";
import { Skeleton } from "@fe/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogPopup,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogClose,
} from "@fe/components/ui/alert-dialog";
import {
  useExamFormat,
  useUpdateExamFormat,
  useExamFormatSections,
  useCreateExamFormatSection,
  useUpdateExamFormatSection,
  useDeleteExamFormatSection,
} from "@/features/exams/hooks/use-exam-formats";
import type { CreateExamFormatSectionDto } from "@/features/exams/types/exam";

type SectionForm = CreateExamFormatSectionDto;

const emptySectionForm = emptyFormatSection(0);

function formatDuration(seconds: number | null | undefined) {
  if (!seconds) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

import { ExamFormActions, ExamFormCard, ExamFormSkeleton } from "@/features/exams/components/exam-form-layout";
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

function SectionForm({
  form,
  setField,
  errors,
  onSubmit,
  onCancel,
  isPending,
  submitLabel,
}: {
  form: SectionForm;
  setField: <K extends keyof SectionForm>(key: K, value: SectionForm[K]) => void;
  errors: Record<string, string | undefined>;
  onSubmit: () => void;
  onCancel: () => void;
  isPending: boolean;
  submitLabel: string;
}) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
      <ExamFormatSectionFields form={form} setField={setField} nameError={errors.name} showPosition />

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={isPending}>
          Hủy
        </Button>
        <Button size="sm" onClick={onSubmit} disabled={isPending}>
          {isPending ? "Đang lưu..." : submitLabel}
        </Button>
      </div>
    </div>
  );
}

export default function ExamFormatEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const formatId = Number(id);

  const { data: examFormat, isLoading } = useExamFormat(formatId);
  const updateExamFormat = useUpdateExamFormat();

  const { data: sections = [], isLoading: isSectionsLoading } = useExamFormatSections(formatId);
  const createSection = useCreateExamFormatSection();
  const updateSection = useUpdateExamFormatSection();
  const deleteSection = useDeleteExamFormatSection();

  const { form, setForm, errors, setErrors, setField } = useExamFormState(emptyExamFormat);

  const [showAddSection, setShowAddSection] = useState(false);
  const [sectionForm, setSectionForm] = useState<SectionForm>({ ...emptySectionForm });
  const [sectionErrors, setSectionErrors] = useState<Record<string, string | undefined>>({});
  const [editingSectionId, setEditingSectionId] = useState<number | null>(null);
  const [editingSectionForm, setEditingSectionForm] = useState<SectionForm>({ ...emptySectionForm });
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);

  useEffect(() => {
    if (examFormat) {
      setForm({
        examTypeId: String(examFormat.examTypeId),
        name: examFormat.name,
        version: examFormat.version ?? "",
        description: examFormat.description ?? "",
        durationSeconds: examFormat.durationSeconds ?? "",
        isActive: examFormat.isActive,
        effectiveFrom: examFormat.effectiveFrom ?? "",
        effectiveTo: examFormat.effectiveTo ?? "",
      });
    }
  }, [examFormat, setForm]);

  const setSectionField = <K extends keyof SectionForm>(key: K, value: SectionForm[K]) => {
    setSectionForm((prev) => ({ ...prev, [key]: value }));
    setSectionErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const setEditingField = <K extends keyof SectionForm>(key: K, value: SectionForm[K]) => {
    setEditingSectionForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateExamFormat(form);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const tid = toast.loading("Đang cập nhật định dạng đề thi...");
    try {
      await updateExamFormat.mutateAsync({
        id: formatId,
        data: getExamFormatPayload(form),
      });
      toast.success("Cập nhật định dạng đề thi thành công!", { id: tid });
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  const handleCreateSection = async () => {
    const nameError = getFormatSectionNameError(sectionForm.name);
    if (nameError) {
      setSectionErrors({ name: nameError });
      return;
    }

    const maxPosition = sections.length > 0 ? Math.max(...sections.map((s) => s.position)) : -1;

    const tid = toast.loading("Đang thêm phần thi...");
    try {
      await createSection.mutateAsync({
        formatId,
        data: getFormatSectionPayload({ ...sectionForm, position: sectionForm.position || maxPosition + 1 }),
      });
      toast.success("Thêm phần thi thành công!", { id: tid });
      setSectionForm({ ...emptySectionForm });
      setShowAddSection(false);
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  const handleStartEdit = (section: (typeof sections)[0]) => {
    setEditingSectionId(section.id);
    setEditingSectionForm({
      name: section.name,
      position: section.position,
      durationSeconds: section.durationSeconds ?? undefined,
      questionCount: section.questionCount ?? undefined,
      description: section.description ?? "",
      instructions: section.instructions ?? "",
      sectionType: section.sectionType ?? "",
    });
  };

  const handleUpdateSection = async (sectionId: number) => {
    const nameError = getFormatSectionNameError(editingSectionForm.name);
    if (nameError) {
      setSectionErrors({ name: nameError });
      return;
    }

    const tid = toast.loading("Đang cập nhật phần thi...");
    try {
      await updateSection.mutateAsync({
        sectionId,
        data: getFormatSectionPayload(editingSectionForm),
      });
      toast.success("Cập nhật phần thi thành công!", { id: tid });
      setEditingSectionId(null);
      setSectionErrors({});
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  const handleDeleteSection = async () => {
    if (deleteTargetId === null) return;
    const tid = toast.loading("Đang xóa phần thi...");
    try {
      await deleteSection.mutateAsync(deleteTargetId);
      toast.success("Xóa phần thi thành công!", { id: tid });
      setDeleteTargetId(null);
    } catch (error) {
      toast.error(getExamFormError(error), { id: tid });
    }
  };

  if (isLoading) return <ExamFormSkeleton rows={5} />;

  if (!examFormat) {
    return (
      <div className="p-6">
        <p>Không tìm thấy định dạng đề thi</p>
      </div>
    );
  }

  return (
    <div className="p-6 mx-auto space-y-6">
      <Button variant="ghost" size="sm" onClick={() => navigate(`/exam-formats/${id}`)} className="-ml-2">
        <ArrowLeft className="size-4" />
        Quay lại chi tiết
      </Button>

      <ExamFormCard title="Chỉnh sửa định dạng đề thi">
        <p className="text-sm text-muted-foreground -mt-2">
          Cập nhật thông tin định dạng đề thi <span className="font-medium">{examFormat.name}</span>.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <ExamFormatFields form={form} errors={errors} setField={setField} />

          <Separator />

          <ExamFormActions
            onCancel={() => navigate(`/exam-formats/${id}`)}
            isPending={updateExamFormat.isPending}
            label="Cập nhật"
            pendingLabel="Đang lưu..."
          />
        </form>
      </ExamFormCard>

      <Separator />

      <ExamFormCard title="Các phần thi (Sections)">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Quản lý các phần thi thuộc định dạng đề thi này.
          </p>
          <Button
            size="sm"
            onClick={() => {
              setShowAddSection(!showAddSection);
              setSectionForm({
                ...emptySectionForm,
                position: sections.length > 0 ? Math.max(...sections.map((s) => s.position)) + 1 : 0,
              });
              setSectionErrors({});
            }}
          >
            <Plus className="size-4 mr-1" />
            Thêm phần thi
          </Button>
        </div>

        {showAddSection && (
          <SectionForm
            form={sectionForm}
            setField={setSectionField}
            errors={sectionErrors}
            onSubmit={() => void handleCreateSection()}
            onCancel={() => {
              setShowAddSection(false);
              setSectionErrors({});
            }}
            isPending={createSection.isPending}
            submitLabel="Thêm"
          />
        )}

        {isSectionsLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : sections.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">
            Chưa có phần thi nào. Nhấn "Thêm phần thi" để bắt đầu.
          </div>
        ) : (
          <div className="space-y-3">
            {[...sections]
              .sort((a, b) => a.position - b.position)
              .map((section) =>
                editingSectionId === section.id ? (
                  <SectionForm
                    key={section.id}
                    form={editingSectionForm}
                    setField={setEditingField}
                    errors={sectionErrors}
                    onSubmit={() => void handleUpdateSection(section.id)}
                    onCancel={() => {
                      setEditingSectionId(null);
                      setSectionErrors({});
                    }}
                    isPending={updateSection.isPending}
                    submitLabel="Cập nhật"
                  />
                ) : (
                  <div
                    key={section.id}
                    className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex items-center justify-center size-9 rounded-md bg-primary/10 text-primary text-sm font-bold">
                        {section.position}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{section.name}</span>
                          {section.sectionType && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                              {section.sectionType}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                          <span>{formatDuration(section.durationSeconds)}</span>
                          {section.questionCount != null && (
                            <span>{section.questionCount} câu hỏi</span>
                    )}
                  </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() => handleStartEdit(section)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-destructive hover:text-destructive"
                        onClick={() => setDeleteTargetId(section.id)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                )
              )}
          </div>
        )}
      </ExamFormCard>

      <AlertDialog open={deleteTargetId !== null} onOpenChange={(open) => !open && setDeleteTargetId(null)}>
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa phần thi</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc chắn muốn xóa phần thi này? Hành động này không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" />}>Hủy</AlertDialogClose>
            <Button variant="destructive" onClick={() => void handleDeleteSection()}>
              Xóa
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </div>
  );
}
