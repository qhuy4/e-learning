import { useEffect, useState } from "react";
import { BookmarkPlus, Check, Headphones, Loader2, X } from "lucide-react";
import { Button } from "@fe/components/ui/button";
import {
  dictionarySuggestion,
  lookupDictionary,
  type DictionaryInfo,
} from "@/shared/lib/dictionary";

export function WordLookup({
  word,
  saved,
  onSpeak,
  onSave,
  onClose,
}: {
  word: string;
  saved: boolean;
  onSpeak: (text: string) => void;
  onSave: (payload: { term: string; definition?: string; pronunciation?: string }) => void;
  onClose: () => void;
}) {
  const [state, setState] = useState<"loading" | "found" | "notfound">("loading");
  const [result, setResult] = useState<DictionaryInfo | null>(null);

  // Gợi ý phiên âm + nghĩa (tiếng Anh) để điền sẵn vào form Flashcard khi bấm "Lưu"
  const suggestion = dictionarySuggestion(result);

  useEffect(() => {
    let cancelled = false;
    lookupDictionary(word)
      .then((info) => {
        if (cancelled) return;
        if (!info) {
          setState("notfound");
          return;
        }
        setResult(info);
        setState("found");
      })
      .catch(() => {
        if (!cancelled) setState("notfound");
      });
    return () => {
      cancelled = true;
    };
  }, [word]);

  return (
    <div className="mt-4 rounded-2xl border border-border bg-muted/40 p-4 animate-in fade-in-0 duration-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-black text-foreground">{word}</span>
          {state === "found" && result?.phonetic && (
            <span className="font-mono text-sm text-muted-foreground">{result.phonetic}</span>
          )}
          <button
            type="button"
            onClick={() => onSpeak(word)}
            className="rounded-full p-1.5 text-primary hover:bg-primary/10"
            title="Nghe phát âm (TTS)"
          >
            <Headphones className="size-4" />
          </button>
          {state === "found" && result?.audioUrl && (
            <a
              href={result.audioUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-full p-1.5 text-primary hover:bg-primary/10"
              title="Nghe phát âm bản xứ (từ dictionaryapi.dev)"
            >
              <Headphones className="size-4" />
            </a>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={saved}
            onClick={() =>
              onSave({
                term: word,
                definition: suggestion.definition,
                pronunciation: suggestion.pronunciation,
              })
            }
            className="gap-1.5 rounded-lg text-xs font-bold text-primary hover:bg-primary/10 hover:text-primary"
          >
            {saved ? (
              <>
                <Check className="size-3.5" />
                Đã lưu
              </>
            ) : (
              <>
                <BookmarkPlus className="size-3.5" />
                Lưu vào Flashcard
              </>
            )}
          </Button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Đóng tra cứu"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-3">
        {state === "loading" && (
          <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Đang tra phiên âm & nghĩa của từ...
          </p>
        )}
        {state === "notfound" && (
          <p className="text-sm font-semibold text-muted-foreground">
            Không tìm thấy tra cứu cho từ này. Bạn có thể lưu từ vào Flashcard và tự ghi chú
            phiên âm, nghĩa tiếng Việt.
          </p>
        )}
        {state === "found" && result && (
          <div className="space-y-2">
            {result.meanings.length === 0 && (
              <p className="text-sm text-muted-foreground">Không có nghĩa tra được.</p>
            )}
            {result.meanings.map((m, mi) => (
              <div key={mi} className="text-sm">
                <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-extrabold text-primary">
                  {m.partOfSpeech || "?"}
                </span>
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {m.definitions.map((d, di) => (
                    <li key={di} className="text-foreground/90">
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
