import { Input } from "@fe/components/ui/input";
import { Textarea } from "@fe/components/ui/textarea";
import { Checkbox } from "@fe/components/ui/checkbox";
import type { ExamDetails } from "../utils/exam-form-values";

type ExamFieldChange = {
  [K in keyof ExamDetails]: [key: K, value: ExamDetails[K]];
}[keyof ExamDetails];

type Props = {
  form: ExamDetails;
  errors: { title?: string };
  setField: (...change: ExamFieldChange) => void;
};

export function ExamFields({ form, errors, setField }: Props) {
  return (
    <>
      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor="exam-title">
          Tiêu đề <span className="text-destructive">*</span>
        </label>
        <Input
          id="exam-title"
          value={form.title}
          onChange={(e) => setField("title", e.target.value)}
          placeholder="VD: Đề thi TOEIC Practice Test 1"
          aria-invalid={!!errors.title}
        />
        {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor="exam-duration">
          Thời lượng (giây)
        </label>
        <Input
          id="exam-duration"
          type="number"
          value={form.durationSeconds}
          onChange={(e) => setField("durationSeconds", e.target.value ? Number(e.target.value) : "")}
          placeholder="VD: 3600"
          min={0}
        />
      </div>

      <div className="space-y-1.5 flex items-end pb-1">
        <div className="flex items-center gap-2">
          <Checkbox
            id="exam-premium"
            checked={form.isPremium}
            onCheckedChange={(checked) => setField("isPremium", !!checked)}
          />
          <label className="text-sm font-medium" htmlFor="exam-premium">
            Premium
          </label>
        </div>
      </div>
    </>
  );
}

export function ExamDescription({ form, setField }: Pick<Props, "form" | "setField">) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium" htmlFor="exam-description">
        Mô tả
      </label>
      <Textarea
        id="exam-description"
        value={form.description}
        onChange={(e) => setField("description", e.target.value)}
        placeholder="Mô tả về đề thi..."
        rows={3}
      />
    </div>
  );
}
