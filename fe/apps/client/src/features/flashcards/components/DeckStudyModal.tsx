import { useEffect, useMemo, useState } from "react";
import {
  AudioLines,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Keyboard,
  RotateCcw,
  Shuffle,
  Volume2,
  X,
  Sparkles,
} from "lucide-react";
import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import type { Flashcard, FlashcardSet, StudyMode } from "../types";

interface DeckStudyModalProps {
  isOpen: boolean;
  onClose: () => void;
  set: FlashcardSet | null;
  cards: Flashcard[];
}

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/[.,;:!?"'()]/g, "").replace(/\s+/g, " ");
}

export function DeckStudyModal({ isOpen, onClose, set, cards: initialCards }: DeckStudyModalProps) {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [mode, setMode] = useState<StudyMode>("FLIP");
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [typingInput, setTypingInput] = useState("");
  const [typingChecked, setTypingChecked] = useState(false);
  const [quizSelected, setQuizSelected] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    if (initialCards.length > 0) {
      setCards(initialCards);
      setIndex(0);
      setIsFlipped(false);
      setTypingInput("");
      setTypingChecked(false);
      setQuizSelected(null);
      setQuizScore(0);
      setIsFinished(false);
    }
  }, [initialCards, isOpen]);

  const currentCard = cards[index];

  // Generate 4 options for quiz mode (1 correct + 3 random from deck)
  const quizOptions = useMemo(() => {
    if (!currentCard || cards.length < 2) return [];
    const correct = currentCard.definition;
    const others = cards
      .filter((c) => c.id !== currentCard.id)
      .map((c) => c.definition);
    // Shuffle others
    const shuffledOthers = [...others].sort(() => 0.5 - Math.random()).slice(0, 3);
    const combined = [correct, ...shuffledOthers].sort(() => 0.5 - Math.random());
    return combined;
  }, [currentCard, cards]);

  const speak = (text?: string) => {
    const target = text || currentCard?.term;
    if (!target || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(target);
    utterance.lang = "en-US";
    window.speechSynthesis.speak(utterance);
  };

  const handleShuffle = () => {
    const shuffled = [...cards].sort(() => 0.5 - Math.random());
    setCards(shuffled);
    setIndex(0);
    setIsFlipped(false);
    setTypingInput("");
    setTypingChecked(false);
    setQuizSelected(null);
  };

  const handleNext = () => {
    if (index < cards.length - 1) {
      setIndex((prev) => prev + 1);
      setIsFlipped(false);
      setTypingInput("");
      setTypingChecked(false);
      setQuizSelected(null);
    } else {
      setIsFinished(true);
    }
  };

  const handlePrev = () => {
    if (index > 0) {
      setIndex((prev) => prev - 1);
      setIsFlipped(false);
      setTypingInput("");
      setTypingChecked(false);
      setQuizSelected(null);
    }
  };

  const handleRestart = () => {
    setIndex(0);
    setIsFlipped(false);
    setTypingInput("");
    setTypingChecked(false);
    setQuizSelected(null);
    setQuizScore(0);
    setIsFinished(false);
  };

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen || isFinished) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (mode === "FLIP") {
        if (e.code === "Space") {
          e.preventDefault();
          setIsFlipped((f) => !f);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          handleNext();
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          handlePrev();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isFinished, mode, index, cards.length]);

  if (!isOpen) return null;

  const progressPercent = cards.length ? Math.round(((index + 1) / cards.length) * 100) : 0;
  const isTypingCorrect = currentCard && normalize(typingInput) === normalize(currentCard.term);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-3 backdrop-blur-sm sm:p-6 animate-in fade-in-0 duration-200">
      <div className="relative flex max-h-[95vh] w-full max-w-4xl flex-col rounded-3xl border border-border bg-card shadow-2xl overflow-hidden">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-border/80 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                {set?.level ?? "Từ vựng"}
              </span>
              <span className="text-xs font-semibold text-muted-foreground">{set?.category}</span>
            </div>
            <h3 className="mt-1 text-lg font-extrabold text-foreground">{set?.title}</h3>
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center gap-1.5 rounded-xl bg-muted/60 p-1">
            <button
              type="button"
              onClick={() => { setMode("FLIP"); setIsFlipped(false); }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                mode === "FLIP" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Lật thẻ
            </button>
            <button
              type="button"
              onClick={() => { setMode("QUIZ"); setQuizSelected(null); }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                mode === "QUIZ" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Trắc nghiệm
            </button>
            <button
              type="button"
              onClick={() => { setMode("TYPING"); setTypingChecked(false); }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                mode === "TYPING" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Gõ từ
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full bg-muted">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8">
          {cards.length === 0 ? (
            <div className="py-20 text-center">
              <p className="text-muted-foreground">Bộ thẻ này hiện chưa có từ vựng nào.</p>
            </div>
          ) : isFinished ? (
            /* Finished Screen */
            <div className="py-12 text-center animate-in zoom-in-95 duration-200">
              <div className="mx-auto flex size-20 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600 shadow-inner">
                <Sparkles className="size-10" />
              </div>
              <h2 className="mt-5 text-2xl font-black text-foreground">Hoàn thành phiên học!</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                Bạn đã luyện tập xong toàn bộ <strong>{cards.length}</strong> từ vựng trong bộ thẻ{" "}
                <strong>{set?.title}</strong>.
              </p>
              {mode === "QUIZ" && (
                <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary/10 px-4 py-2 text-sm font-bold text-primary">
                  <span>Điểm trắc nghiệm: {quizScore}/{cards.length} câu đúng</span>
                </div>
              )}
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Button onClick={handleRestart} className="gap-2 font-bold">
                  <RotateCcw className="size-4" />
                  Luyện tập lại
                </Button>
                <Button variant="outline" onClick={handleShuffle} className="gap-2 font-bold">
                  <Shuffle className="size-4" />
                  Xáo trộn & học lại
                </Button>
                <Button variant="ghost" onClick={onClose} className="font-bold">
                  Đóng
                </Button>
              </div>
            </div>
          ) : mode === "FLIP" ? (
            /* Mode 1: FLIP CARD */
            <div className="flex flex-col items-center">
              <div
                onClick={() => setIsFlipped(!isFlipped)}
                role="button"
                tabIndex={0}
                className="relative flex min-h-[320px] w-full max-w-2xl cursor-pointer select-none flex-col items-center justify-center rounded-3xl border-2 border-primary/20 bg-gradient-to-b from-primary/5 via-card to-card p-8 text-center shadow-lg transition-all hover:border-primary/40 sm:p-12"
              >
                {!isFlipped ? (
                  /* Front */
                  <div className="flex flex-col items-center">
                    <span className="text-xs font-extrabold uppercase tracking-widest text-primary">
                      Mặt trước (Từ tiếng Anh)
                    </span>
                    <div className="mt-5 flex items-center justify-center gap-4">
                      <h2 className="text-4xl font-black text-foreground sm:text-5xl">{currentCard.term}</h2>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speak(currentCard.term);
                        }}
                        className="rounded-full bg-primary/10 p-3 text-primary transition-all hover:scale-110 hover:bg-primary/20"
                        title="Nghe phát âm"
                      >
                        <Volume2 className="size-6" />
                      </button>
                    </div>
                    {currentCard.pronunciation && (
                      <p className="mt-3 font-mono text-base font-semibold text-muted-foreground">
                        {currentCard.pronunciation}
                      </p>
                    )}
                    <p className="mt-10 inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground/80">
                      <HelpCircle className="size-4" />
                      Nhấn vào thẻ hoặc bấm phím cách (Space) để lật xem nghĩa
                    </p>
                  </div>
                ) : (
                  /* Back */
                  <div className="flex flex-col items-center animate-in fade-in-50 duration-200">
                    <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-600">
                      Mặt sau (Giải nghĩa & Ví dụ)
                    </span>
                    <p className="mt-4 text-3xl font-black text-foreground sm:text-4xl">
                      {currentCard.definition}
                    </p>
                    {currentCard.exampleSentence && (
                      <div className="mt-6 max-w-xl rounded-2xl bg-muted/60 p-5 text-left">
                        <p className="font-semibold text-foreground">“{currentCard.exampleSentence}”</p>
                        {currentCard.exampleTranslation && (
                          <p className="mt-1.5 text-sm text-muted-foreground">{currentCard.exampleTranslation}</p>
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speak(currentCard.term);
                      }}
                      className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary/10 px-4 py-2 text-xs font-bold text-primary hover:bg-primary/20"
                    >
                      <AudioLines className="size-4" />
                      Nghe lại phát âm: {currentCard.term}
                    </button>
                  </div>
                )}
              </div>

              {/* Bottom Controls */}
              <div className="mt-8 flex w-full max-w-2xl items-center justify-between">
                <Button
                  variant="outline"
                  onClick={handlePrev}
                  disabled={index === 0}
                  className="gap-2 rounded-xl font-bold"
                >
                  <ChevronLeft className="size-4" />
                  Từ trước
                </Button>

                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-muted px-4 py-1.5 text-xs font-extrabold text-muted-foreground">
                    {index + 1} / {cards.length}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleShuffle}
                    title="Xáo trộn thứ tự"
                    className="rounded-xl"
                  >
                    <Shuffle className="size-4" />
                  </Button>
                </div>

                <Button
                  onClick={handleNext}
                  className="gap-2 rounded-xl font-bold"
                >
                  {index < cards.length - 1 ? "Từ tiếp theo" : "Hoàn thành"}
                  <ChevronRight className="size-4" />
                </Button>
              </div>

              {/* Shortcut hint */}
              <div className="mt-4 hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
                <Keyboard className="size-3.5" />
                <span>Mẹo: <strong>Space</strong> để lật thẻ · <strong>← / →</strong> để chuyển thẻ</span>
              </div>
            </div>
          ) : mode === "QUIZ" ? (
            /* Mode 2: QUIZ */
            <div className="mx-auto max-w-2xl text-center">
              <span className="text-xs font-extrabold uppercase tracking-widest text-primary">
                Câu {index + 1} / {cards.length}
              </span>
              <div className="mt-4 flex items-center justify-center gap-3">
                <h2 className="text-3xl font-black text-foreground sm:text-4xl">{currentCard.term}</h2>
                <button
                  type="button"
                  onClick={() => speak(currentCard.term)}
                  className="rounded-full bg-primary/10 p-2 text-primary hover:bg-primary/20"
                >
                  <Volume2 className="size-5" />
                </button>
              </div>
              {currentCard.pronunciation && (
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{currentCard.pronunciation}</p>
              )}
              <p className="mt-6 text-sm font-semibold text-muted-foreground">
                Chọn định nghĩa tiếng Việt chính xác nhất:
              </p>

              {/* 4 Choices */}
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {quizOptions.map((opt) => {
                  const isChosen = quizSelected === opt;
                  const isCorrectAnswer = opt === currentCard.definition;
                  let btnStyle = "border-border bg-card hover:bg-muted/60 text-foreground";

                  if (quizSelected) {
                    if (isCorrectAnswer) {
                      btnStyle = "border-emerald-500 bg-emerald-50 text-emerald-800 font-extrabold ring-2 ring-emerald-500/20";
                    } else if (isChosen) {
                      btnStyle = "border-rose-500 bg-rose-50 text-rose-800 font-bold";
                    } else {
                      btnStyle = "opacity-50 border-border bg-muted/30 text-muted-foreground";
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={!!quizSelected}
                      onClick={() => {
                        setQuizSelected(opt);
                        if (opt === currentCard.definition) {
                          setQuizScore((s) => s + 1);
                        }
                      }}
                      className={`min-h-[64px] rounded-2xl border p-4 text-left text-sm font-medium transition-all ${btnStyle}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {quizSelected && (
                <div className="mt-8 flex justify-center animate-in fade-in-0 duration-150">
                  <Button onClick={handleNext} className="gap-2 rounded-xl font-bold">
                    {index < cards.length - 1 ? "Câu tiếp theo" : "Xem kết quả"}
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              )}
            </div>
          ) : (
            /* Mode 3: TYPING */
            <div className="mx-auto max-w-xl text-center">
              <span className="text-xs font-extrabold uppercase tracking-widest text-primary">
                Gõ từ vựng {index + 1} / {cards.length}
              </span>
              <p className="mt-4 text-2xl font-black text-foreground sm:text-3xl">
                {currentCard.definition}
              </p>
              {currentCard.exampleSentence && (
                <p className="mt-4 rounded-xl bg-muted/60 p-4 text-sm font-semibold text-muted-foreground">
                  “{currentCard.exampleSentence.replace(new RegExp(currentCard.term, "gi"), "_________")}”
                </p>
              )}

              <div className="mt-6 flex flex-col items-center gap-3">
                <Input
                  value={typingInput}
                  onChange={(e) => setTypingInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !typingChecked) {
                      setTypingChecked(true);
                      speak(currentCard.term);
                    }
                  }}
                  placeholder="Gõ từ tiếng Anh tương ứng..."
                  disabled={typingChecked}
                  className="max-w-md text-center text-lg font-bold"
                  autoFocus
                />

                {!typingChecked ? (
                  <Button
                    onClick={() => {
                      setTypingChecked(true);
                      speak(currentCard.term);
                    }}
                    disabled={!typingInput.trim()}
                    className="mt-2 rounded-xl font-bold"
                  >
                    Kiểm tra đáp án
                  </Button>
                ) : (
                  <div className="mt-3 w-full animate-in fade-in-0 duration-150">
                    <p className={`text-base font-extrabold ${isTypingCorrect ? "text-emerald-600" : "text-rose-600"}`}>
                      {isTypingCorrect ? "Chính xác tuyệt đối!" : `Đáp án đúng là: ${currentCard.term}`}
                    </p>
                    {currentCard.pronunciation && (
                      <p className="mt-1 text-xs text-muted-foreground">{currentCard.pronunciation}</p>
                    )}
                    <Button onClick={handleNext} className="mt-4 rounded-xl font-bold">
                      {index < cards.length - 1 ? "Từ tiếp theo" : "Xem tổng kết"}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
