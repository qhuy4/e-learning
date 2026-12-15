import { ArrowDownUp } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger } from "../ui/select";

export type CourseSortOption = { value: string; label: string };

export function CourseSortSelect({
  value,
  options,
  onChange,
}: {
  value: string;
  options: CourseSortOption[];
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label="Sắp xếp khóa học"
        className="min-w-52 justify-between bg-background"
      >
        <span className="inline-flex items-center gap-2">
          <ArrowDownUp aria-hidden className="size-4 text-muted-foreground" />
          {options.find((option) => option.value === value)?.label}
        </span>
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false}>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
