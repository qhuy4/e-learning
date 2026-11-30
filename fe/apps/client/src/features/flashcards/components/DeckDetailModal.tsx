import { useState } from "react";
import {
  BookOpen,
  Play,
  Search,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import type { Flashcard, FlashcardSet } from "../types";

interface DeckDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  set: FlashcardSet | null;
  cards: Flashcard[];
  onStartStudy: (set: FlashcardSet) => void;
  onDeleteCard?: (cardId: number) => void;
}

export function DeckDetailModal({
  isOpen,
  onClose,
  set,
  cards,
  onStartStudy,
  onDeleteCard,
}: DeckDetailModalProps) {
  const [search, setSearch] = useState("");

  if (!isOpen || !set) return null;

  const speak = (term: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(term);
    utterance.lang = "en-US";
    window.speechSynthesis.speak(utterance);
  };

  const filteredCards = cards.filter(
    (c) =>
      c.term.toLowerCase().includes(search.toLowerCase()) ||
      c.definition.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-3 backdrop-blur-sm sm:p-6 animate-in fade-in-0 duration-200">
      <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col rounded-3xl border border-border bg-card shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="border-b border-border/80 px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                  {set.level ?? "Mọi trình độ"}
                </span>
                <span className="text-xs font-semibold text-muted-foreground">{set.category}</span>
                {!set.isSystem && (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                    Bộ thẻ của bạn
                  </span>
                )}
              </div>
              <h2 className="mt-2 text-2xl font-black text-foreground">{set.title}</h2>
              {set.description && (
                <p className="mt-1 text-sm text-muted-foreground">{set.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Tìm từ vựng trong bộ này..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 text-sm"
              />
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-muted-foreground">
                Tổng cộng <strong>{cards.length}</strong> từ vựng
              </span>
              <Button
                onClick={() => {
                  onClose();
                  onStartStudy(set);
                }}
                className="gap-2 font-bold"
              >
                <Play className="size-4 fill-current" />
                Luyện tập bộ này
              </Button>
            </div>
          </div>
        </div>

        {/* Word List Table */}
        <div className="flex-1 overflow-y-auto p-6">
          {filteredCards.length === 0 ? (
            <div className="py-16 text-center">
              <BookOpen className="mx-auto size-10 text-muted-foreground/50" />
              <p className="mt-3 text-sm text-muted-foreground">
                {search ? "Không tìm thấy từ vựng nào khớp với tìm kiếm." : "Bộ thẻ này chưa có từ vựng nào."}
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {filteredCards.map((card, idx) => (
                <div
                  key={card.id || idx}
                  className="group relative flex flex-col justify-between rounded-2xl border border-border/70 bg-card p-4 transition-all hover:border-primary/30 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-extrabold text-foreground">{card.term}</span>
                        <button
                          type="button"
                          onClick={() => speak(card.term)}
                          className="rounded-full p-1 text-primary transition-colors hover:bg-primary/10"
                          title="Phát âm"
                        >
                          <Volume2 className="size-4" />
                        </button>
                      </div>

                      {!set.isSystem && onDeleteCard && (
                        <button
                          type="button"
                          onClick={() => onDeleteCard(card.id)}
                          className="rounded-lg p-1 text-muted-foreground opacity-0 transition-all hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                          title="Xóa từ này"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>

                    {card.pronunciation && (
                      <p className="mt-0.5 font-mono text-xs text-muted-foreground">{card.pronunciation}</p>
                    )}

                    <p className="mt-2 text-sm font-bold text-foreground/90">{card.definition}</p>

                    {card.exampleSentence && (
                      <div className="mt-2.5 rounded-lg bg-muted/40 p-2.5 text-xs text-muted-foreground">
                        <p className="italic font-medium text-foreground/80">“{card.exampleSentence}”</p>
                        {card.exampleTranslation && (
                          <p className="mt-1 text-[11px] text-muted-foreground">{card.exampleTranslation}</p>
                        )}
                      </div>
                    )}
                  </div>

                  {card.isLearned && (
                    <div className="mt-3 flex items-center justify-end">
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                        Đã học
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
