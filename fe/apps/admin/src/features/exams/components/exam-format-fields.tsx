import { Input } from "@fe/components/ui/input";
import { Textarea } from "@fe/components/ui/textarea";
import { Checkbox } from "@fe/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@fe/components/ui/select";
import { useExamTypes } from "../hooks/use-exam-types";
import type { ExamFormatDetails } from "../utils/exam-form-values";

export function ExamFormatFields({
  form,
  errors,
  setField,
  isCreating = false,
}: {
  form: ExamFormatDetails;
  errors: Partial<Record<keyof ExamFormatDetails, string>>;
  setField: <K extends keyof ExamFormatDetails>(key: K, value: ExamFormatDetails[K]) => void;
  isCreating?: boolean;
}) {
  const { data: examTypes = [] } = useExamTypes();

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">
            Loại đề thi {isCreating && <span className="text-destructive">*</span>}
          </label>
          <Select
            value={form.examTypeId}
            items={examTypes.map((et) => ({ value: String(et.id), label: et.name }))}
            onValueChange={(v) => setField("examTypeId", v ?? "")}
          >
            <SelectTrigger aria-invalid={!!errors.examTypeId}>
              <SelectValue placeholder="Chọn loại đề thi" />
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
          <label className="text-sm font-medium" htmlFor="ef-name">
            Tên định dạng <span className="text-destructive">*</span>
          </label>
          <Input
            id="ef-name"
            value={form.name}
            onChange={(e) => setField("name", e.target.value)}
            placeholder="VD: TOEIC Full Test 2024"
            aria-invalid={!!errors.name}
          />
          {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium" htmlFor="ef-version">
            Phiên bản
          </label>
          <Input
            id="ef-version"
            value={form.version}
            onChange={(e) => setField("version", e.target.value)}
            placeholder="VD: 1.0"
            className="font-mono"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium" htmlFor="ef-duration">
            Thời lượng (giây)
          </label>
          <Input
            id="ef-duration"
            type="number"
            value={form.durationSeconds}
            onChange={(e) => setField("durationSeconds", e.target.value ? Number(e.target.value) : "")}
            placeholder="VD: 7200"
            min={0}
          />
        </div>

        <div className="space-y-1.5 flex items-end pb-1">
          <div className="flex items-center gap-2">
            <Checkbox
              id="ef-active"
              checked={form.isActive}
              onCheckedChange={(checked) => setField("isActive", !!checked)}
            />
            <label className="text-sm font-medium" htmlFor="ef-active">
              Hoạt động
            </label>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor="ef-description">
          Mô tả
        </label>
        <Textarea
          id="ef-description"
          value={form.description}
          onChange={(e) => setField("description", e.target.value)}
          placeholder="Mô tả về định dạng đề thi..."
          rows={3}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium" htmlFor="ef-from">
            Có hiệu lực từ
          </label>
          <Input
            id="ef-from"
            type="date"
            value={form.effectiveFrom}
            onChange={(e) => setField("effectiveFrom", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium" htmlFor="ef-to">
            Có hiệu lực đến
          </label>
          <Input
            id="ef-to"
            type="date"
            value={form.effectiveTo}
            onChange={(e) => setField("effectiveTo", e.target.value)}
            aria-invalid={!!errors.effectiveTo}
          />
          {errors.effectiveTo && <p className="text-xs text-destructive">{errors.effectiveTo}</p>}
        </div>
      </div>
    </>
  );
}
