import { Input } from "@fe/components/ui/input";
import { Textarea } from "@fe/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@fe/components/ui/select";
import { SECTION_TYPE_NONE, SECTION_TYPE_OPTIONS, type CreateExamFormatSectionDto } from "../types/exam";

export function ExamFormatSectionFields({
  form,
  setField,
  nameError,
  showPosition = false,
}: {
  form: CreateExamFormatSectionDto;
  setField: <K extends keyof CreateExamFormatSectionDto>(key: K, value: CreateExamFormatSectionDto[K]) => void;
  nameError?: string;
  showPosition?: boolean;
}) {
  return (
    <>
      <div className={showPosition ? "grid grid-cols-1 md:grid-cols-3 gap-4" : "grid grid-cols-1 md:grid-cols-2 gap-4"}>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">
            Tên phần thi <span className="text-destructive">*</span>
          </label>
          <Input
            value={form.name}
            onChange={(e) => setField("name", e.target.value)}
            placeholder="VD: Listening Comprehension"
            aria-invalid={!!nameError}
          />
          {nameError && <p className="text-xs text-destructive">{nameError}</p>}
        </div>

        {showPosition && (
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Thứ tự</label>
            <Input
              type="number"
              value={form.position}
              onChange={(e) => setField("position", Number(e.target.value))}
              min={0}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-sm font-medium">Thời lượng (giây)</label>
          <Input
            type="number"
            value={form.durationSeconds ?? ""}
            onChange={(e) =>
              setField("durationSeconds", e.target.value ? Number(e.target.value) : undefined)
            }
            placeholder="VD: 3600"
            min={0}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium">Số câu hỏi</label>
          <Input
            type="number"
            value={form.questionCount ?? ""}
            onChange={(e) =>
              setField("questionCount", e.target.value ? Number(e.target.value) : undefined)
            }
            placeholder="VD: 100"
            min={0}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-sm font-medium">Kỹ năng (section_type)</label>
          <Select
            items={[
              { value: SECTION_TYPE_NONE, label: "— Chưa gán —" },
              ...SECTION_TYPE_OPTIONS,
            ]}
            value={form.sectionType || SECTION_TYPE_NONE}
            onValueChange={(value) =>
              setField("sectionType", value === SECTION_TYPE_NONE ? null : value)
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Chọn kỹ năng" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SECTION_TYPE_NONE}>— Chưa gán —</SelectItem>
              {SECTION_TYPE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">Mô tả</label>
        <Textarea
          value={form.description ?? ""}
          onChange={(e) => setField("description", e.target.value)}
          placeholder="Mô tả về phần thi..."
          rows={2}
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">Hướng dẫn</label>
        <Textarea
          value={form.instructions ?? ""}
          onChange={(e) => setField("instructions", e.target.value)}
          placeholder="Hướng dẫn cho phần thi..."
          rows={2}
        />
      </div>
    </>
  );
}
