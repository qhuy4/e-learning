import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { DataTableMeta } from "./data-table-features";

interface SortHeaderProps {
  label: string;
  columnId: string;
  info: { table: { options: { meta?: DataTableMeta } } };
  align?: "start" | "end";
}

export function SortHeader({ label, columnId, info, align = "start" }: SortHeaderProps) {
  const meta = info.table.options.meta;
  const sortOrder = meta?.sortBy === columnId ? meta.sortOrder : undefined;
  const Icon = sortOrder === "asc" ? ArrowUp : sortOrder === "desc" ? ArrowDown : ArrowUpDown;
  const alignment = align === "end" ? "w-full justify-end text-right" : "text-left";

  return (
    <button
      type="button"
      className={"flex items-center gap-1 cursor-pointer select-none hover:text-foreground font-medium bg-transparent border-none p-0 outline-none " + alignment}
      onClick={(event) => {
        event.stopPropagation();
        meta?.onSortChange?.(columnId, sortOrder === "asc" ? "desc" : "asc");
      }}
    >
      <span>{label}</span>
      <Icon className={"h-3.5 w-3.5 ml-1" + (sortOrder ? "" : " text-muted-foreground/30")} />
    </button>
  );
}
