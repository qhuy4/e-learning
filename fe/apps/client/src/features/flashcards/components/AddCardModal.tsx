import { useState, useEffect } from "react";
import { PlusCircle, X } from "lucide-react";
import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import { Textarea } from "@fe/components/ui/textarea";
import { dictionarySuggestion, lookupDictionary } from "@/shared/lib/dictionary";
import type { FlashcardSet } from "../types";

interface AddCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    setId?: number;
    term: string;
    definition: string;
    pronunciation?: string;
    exampleSentence?: string;
    exampleTranslation?: string;
  }) => Promise<void>;
  personalSets: FlashcardSet[];
  defaultSetId?: number;
  initialTerm?: string;
  initialSentence?: string;
  initialDefinition?: string;
  initialPronunciation?: string;
}

export function AddCardModal({
  isOpen,
  onClose,
  onSubmit,
  personalSets,
  defaultSetId,
  initialTerm = "",
  initialSentence = "",
  initialDefinition = "",
  initialPronunciation = "",
}: AddCardModalProps) {
  const [term, setTerm] = useState("");
  const [definition, setDefinition] = useState("");
  const [pronunciation, setPronunciation] = useState("");
  const [exampleSentence, setExampleSentence] = useState("");
  const [exampleTranslation, setExampleTranslation] = useState("");
  const [selectedSetId, setSelectedSetId] = useState<number | undefined>(defaultSetId);
  const [submitting, setSubmitting] = useState(false);
  const [autoFilling, setAutoFilling] = useState(false);
  const [autoFillNote, setAutoFillNote] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTerm(initialTerm);
      setExampleSentence(initialSentence);
      setDefinition(initialDefinition);
      setPronunciation(initialPronunciation);
      setExampleTranslation("");
      setSelectedSetId(defaultSetId || (personalSets[0]?.id));
      setAutoFillNote(null);
      setAutoFilling(false);
    }
  }, [
    isOpen,
    initialTerm,
    initialSentence,
    initialDefinition,
    initialPronunciation,
    defaultSetId,
    personalSets,
  ]);

  if (!isOpen) return null;

  const handleTermBlur = async () => {
    const clean = term.trim();
    if (!clean || autoFilling) return;
    // Chỉ tra khi còn thiếu phiên âm hoặc nghĩa
    if (pronunciation.trim() && definition.trim()) return;

    setAutoFilling(true);
    try {
      const suggestion = dictionarySuggestion(await lookupDictionary(clean));
      const fillPronunciation = !pronunciation.trim() && !!suggestion.pronunciation;
      const fillDefinition = !definition.trim() && !!suggestion.definition;
      if (fillPronunciation) setPronunciation(suggestion.pronunciation!);
      if (fillDefinition) setDefinition(suggestion.definition!);
      if (fillPronunciation || fillDefinition) {
        setAutoFillNote("Đã tự điền phiên âm & nghĩa từ từ điển — bạn có thể sửa lại.");
      }
    } catch {
      // Không tra được thì để người dùng tự điền
    } finally {
      setAutoFilling(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!term.trim() || !definition.trim() || submitting || autoFilling) return;
    setSubmitting(true);
    try {
      await onSubmit({
        setId: selectedSetId,
        term: term.trim(),
        definition: definition.trim(),
        pronunciation: pronunciation.trim() || undefined,
        exampleSentence: exampleSentence.trim() || undefined,
        exampleTranslation: exampleTranslation.trim() || undefined,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm animate-in fade-in-0 duration-200">
      <div className="relative max-h-[95vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="size-5" />
        </button>

        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <PlusCircle className="size-6" />
          </span>
          <div>
            <h3 className="text-xl font-extrabold text-foreground">Thêm từ vựng vào Flashcard</h3>
            <p className="text-xs text-muted-foreground">Lưu từ mới để ôn tập và ghi nhớ lâu dài</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {personalSets.length > 0 && (
            <div>
              <label className="text-xs font-bold text-foreground">Lưu vào bộ thẻ</label>
              <select
                value={selectedSetId ?? ""}
                onChange={(e) => setSelectedSetId(e.target.value ? Number(e.target.value) : undefined)}
                className="mt-1.5 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm font-semibold shadow-sm focus:border-primary focus:outline-none"
              >
                <option value="">Sổ từ vựng mặc định</option>
                {personalSets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.cardCount} từ)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-foreground">Từ tiếng Anh *</label>
              <Input
                required
                placeholder="Ví dụ: negotiate, deadline..."
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                onBlur={handleTermBlur}
                className="mt-1.5 font-bold"
                autoFocus
              />
            </div>
            <div>
              <label className="text-xs font-bold text-foreground">Phiên âm IPA</label>
              <Input
                placeholder="/nɪˈɡəʊʃieɪt/"
                value={pronunciation}
                onChange={(e) => setPronunciation(e.target.value)}
                className="mt-1.5 font-mono text-sm"
              />
            </div>
          </div>

          {(autoFilling || autoFillNote) && (
            <p className="text-xs font-semibold text-muted-foreground">
              {autoFilling ? "Đang tra phiên âm & nghĩa từ từ điển..." : autoFillNote}
            </p>
          )}

          <div>
            <label className="text-xs font-bold text-foreground">Giải nghĩa tiếng Việt *</label>
            <Input
              required
              placeholder="Ví dụ: đàm phán, thương lượng hợp đồng"
              value={definition}
              onChange={(e) => setDefinition(e.target.value)}
              className="mt-1.5 font-semibold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-foreground">Câu ví dụ tiếng Anh (tùy chọn)</label>
            <Textarea
              placeholder="They negotiated a new business contract."
              value={exampleSentence}
              onChange={(e) => setExampleSentence(e.target.value)}
              className="mt-1.5 resize-none text-sm"
              rows={2}
            />
          </div>

          <div>
            <label className="text-xs font-bold text-foreground">Dịch nghĩa câu ví dụ (tùy chọn)</label>
            <Input
              placeholder="Họ đã đàm phán một hợp đồng kinh doanh mới."
              value={exampleTranslation}
              onChange={(e) => setExampleTranslation(e.target.value)}
              className="mt-1.5 text-sm"
            />
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={!term.trim() || !definition.trim() || submitting || autoFilling}
              className="font-bold"
            >
              {submitting ? "Đang lưu..." : autoFilling ? "Đang tra phiên âm..." : "Lưu vào Flashcard"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
