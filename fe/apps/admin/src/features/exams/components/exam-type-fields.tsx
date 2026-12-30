import { Input } from "@fe/components/ui/input";

export function ExamTypeFields({
  form,
  errors,
  setField,
}: {
  form: { name: string; description: string };
  errors: { name?: string };
  setField: (key: "name" | "description", value: string) => void;
}) {
  return (
    <>
      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor="et-name">
          Tên loại đề thi <span className="text-destructive">*</span>
        </label>
        <Input
          id="et-name"
          value={form.name}
          onChange={(e) => setField("name", e.target.value)}
          placeholder="VD: Test of English for International Communication"
          aria-invalid={!!errors.name}
        />
        {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium" htmlFor="et-description">
          Mô tả
        </label>
        <textarea
          id="et-description"
          value={form.description}
          onChange={(e) => setField("description", e.target.value)}
          placeholder="Mô tả về loại đề thi..."
          rows={4}
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>
    </>
  );
}
