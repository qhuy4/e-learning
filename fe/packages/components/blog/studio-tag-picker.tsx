import { useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { Input } from "../ui/input";
import { matchesBlogTerm, type Term } from "./model";

const MAX_TAGS = 15;

export function BlogTagPicker({
  tags,
  selected,
  onChange,
}: {
  tags: Term[];
  selected: number[];
  onChange: (ids: number[]) => void;
}) {
  const [query, setQuery] = useState("");
  const visibleTags = tags.filter((tag) => matchesBlogTerm(tag.name, query));
  const atLimit = selected.length >= MAX_TAGS;

  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="sr-only">Thẻ bài viết</legend>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium" aria-hidden>
          Thẻ
        </span>
        <span
          role="status"
          className="text-xs tabular-nums text-muted-foreground"
        >
          Đã chọn {selected.length}/{MAX_TAGS}
        </span>
      </div>
      {tags.length > 8 && (
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Tìm thẻ bài viết"
            placeholder="Tìm thẻ…"
            className="pl-8"
          />
        </div>
      )}
      {visibleTags.length > 0 ? (
        <div className="flex max-h-44 flex-wrap content-start gap-1.5 overflow-y-auto overscroll-contain p-1 [scrollbar-width:thin]">
          {visibleTags.map((tag) => {
            const id = Number(tag.id);
            const checked = selected.includes(id);
            const Icon = checked ? Check : Plus;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={checked}
                disabled={!checked && atLimit}
                className="blog-studio-tag inline-flex min-h-7 min-w-0 max-w-full cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-45"
                onClick={() =>
                  onChange(
                    checked
                      ? selected.filter((key) => key !== id)
                      : [...selected, id],
                  )
                }
              >
                <Icon className="size-3.5 shrink-0" aria-hidden />
                <span className="[overflow-wrap:anywhere]">{tag.name}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {tags.length ? "Không tìm thấy thẻ phù hợp." : "Chưa có thẻ."}
        </p>
      )}
    </fieldset>
  );
}
