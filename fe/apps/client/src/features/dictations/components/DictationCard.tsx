import { ChevronRight, Gauge, Headphones, Layers3 } from "lucide-react";
import type { DictationSummary } from "../types";
import { levelShortLabel } from "../utils";

export function DictationCard({
  dictation,
  onOpen,
}: {
  dictation: DictationSummary;
  onOpen: (id: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(dictation.id)}
      className="group flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left shadow-sm transition-all hover:border-primary/50 hover:shadow-md"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
        <Headphones className="size-5" />
      </span>

      <div className="min-w-0 flex-1">
        <h3 className="truncate text-base font-extrabold text-foreground group-hover:text-primary">
          {dictation.title}
        </h3>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          {dictation.description || "Bài nghe chép chính tả"}
        </p>
      </div>

      <div className="hidden shrink-0 items-center gap-x-4 text-xs font-semibold text-muted-foreground sm:flex">
        {dictation.userLastPosition != null && dictation.userLastPosition > 0 && (
          <span
            className={
              dictation.userLastPosition >= dictation.sentenceCount
                ? "rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
            }
          >
            {dictation.userLastPosition >= dictation.sentenceCount
              ? "Đã hoàn thành"
              : `Đang làm: câu ${Math.min(dictation.userLastPosition + 1, dictation.sentenceCount)}/${dictation.sentenceCount}`}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <Layers3 className="size-3.5" />
          {dictation.sentenceCount} câu
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Gauge className="size-3.5" />
          {dictation.audioSource === "UPLOAD" ? "Audio thật" : "Giọng đọc máy"}
        </span>
        <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-extrabold">
          {levelShortLabel(dictation.level)}
        </span>
      </div>

      <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition-opacity group-hover:opacity-90">
        Luyện nghe
        <ChevronRight className="size-4" />
      </span>
    </button>
  );
}
