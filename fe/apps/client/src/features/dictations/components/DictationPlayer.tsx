import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileText,
  Gauge,
  Headphones,
  Keyboard,
  Loader2,
  RefreshCw,
  SkipForward,
  Square,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@fe/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@fe/components/ui/popover";
import { api } from "@/shared/lib/axios";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { AddCardModal } from "@/features/flashcards/components/AddCardModal";
import type { FlashcardSet } from "@/features/flashcards/types";
import { dictationService } from "../services/dictation.service";
import { dictionarySuggestion, lookupDictionary } from "@/shared/lib/dictionary";
import type { DictationDetailDto } from "../types";
import {
  diffSentence,
  normalizeWord,
  resolveAudioUrl,
  speakText,
  stopSpeech,
  tokenize,
  type SentenceDiff,
} from "../utils";
import { DiffView } from "./DiffView";
import { WordLookup } from "./WordLookup";

type HintMode = "WORD" | "SENTENCE";
type SentenceStatus = "pending" | "correct";
type Stage = "PRACTICE" | "DONE";

interface DictationPlayerProps {
  dictationId: number;
  onExit: () => void;
  onNextLesson?: () => void;
  nextLessonTitle?: string | null;
  onPrevLesson?: () => void;
  prevLessonTitle?: string | null;
}

const SPEEDS = [0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1, 1.1, 1.2, 1.25, 1.3, 1.4, 1.5];

function isDiffCorrect(diff: SentenceDiff): boolean {
  return diff.wrongUserIdx.length === 0 && diff.wrongTargetIdx.length === 0;
}

function targetWordCountOf(sentence: string): number {
  return tokenize(sentence).length;
}

export function DictationPlayer({
  dictationId,
  onExit,
  onNextLesson,
  nextLessonTitle,
  onPrevLesson,
  prevLessonTitle,
}: DictationPlayerProps) {
  const { isAuthenticated } = useAuth();

  const [detail, setDetail] = useState<DictationDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [stage, setStage] = useState<Stage>("PRACTICE");
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [status, setStatus] = useState<Record<number, SentenceStatus>>({});
  const [diffs, setDiffs] = useState<Record<number, SentenceDiff>>({});
  const [revealUpto, setRevealUpto] = useState<Record<number, number>>({});
  const [hintMode, setHintMode] = useState<HintMode>("WORD");
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [playingAll, setPlayingAll] = useState(false);
  const [scrollX, setScrollX] = useState(0);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [lookupWord, setLookupWord] = useState<string | null>(null);
  const [resumeNotice, setResumeNotice] = useState<string | null>(null);

  const [personalSets, setPersonalSets] = useState<FlashcardSet[]>([]);
  const [saveTarget, setSaveTarget] = useState<{
    term: string;
    sentence: string;
    definition?: string;
    pronunciation?: string;
  } | null>(null);
  const [savedWords, setSavedWords] = useState<Set<string>>(new Set());
  const [transcriptLookup, setTranscriptLookup] = useState<{ sentenceId: number; word: string } | null>(
    null,
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stopAtRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const ttsTimerRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const playAllIdxRef = useRef<number>(0);
  const idxRef = useRef<number>(0);

  useEffect(() => {
    idxRef.current = idx;
  }, [idx]);

  const sentences = useMemo(() => detail?.sentences ?? [], [detail]);
  const current = sentences[idx];
  const hasRealAudio = detail?.audioSource === "UPLOAD" && !!detail?.audioUrl;
  const audioSrc = resolveAudioUrl(detail?.audioUrl);

  const doneCount = sentences.filter((s) => status[s.id] === "correct").length;

  const resetSession = useCallback(() => {
    stopSpeech();
    if (ttsTimerRef.current) window.clearTimeout(ttsTimerRef.current);
    if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
    const audio = audioRef.current;
    if (audio) audio.pause();
    stopAtRef.current = null;
    playAllIdxRef.current = 0;
    setStage("PRACTICE");
    setIdx(0);
    setAnswers({});
    setStatus({});
    setDiffs({});
    setRevealUpto({});
    setPlaying(false);
    setPlayingAll(false);
    setScrollX(0);
    setLookupWord(null);
    setResumeNotice(null);
  }, []);

  // Load lesson detail
  useEffect(() => {
    let cancelled = false;
    dictationService
      .detail(dictationId)
      .then((d) => {
        if (cancelled) return;
        setDetail(d);
        setLoadError(null);
        resetSession();
        if (d.ttsRate && Number.isFinite(d.ttsRate)) {
          setSpeed(Math.min(1.5, Math.max(0.5, d.ttsRate)));
        }
        const saved = d.userLastPosition ?? 0;
        if (saved > 0 && saved < d.sentences.length) {
          setIdx(saved);
          setResumeNotice(
            `Tiếp tục luyện từ câu ${saved + 1}/${d.sentences.length} — tiến trình đã lưu từ phiên trước (đăng nhập để lưu tiến trình).`,
          );
        } else if (saved >= d.sentences.length && d.sentences.length > 0) {
          setResumeNotice(
            "Bạn đã hoàn thành bài nghe này ở phiên trước — hệ thống bắt đầu lại từ đầu để bạn luyện thêm.",
          );
        }
      })
      .catch(() => {
        if (cancelled) return;
        setDetail(null);
        setLoadError("Không tải được bài nghe. Vui lòng thử lại.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      stopSpeech();
    };
  }, [dictationId, resetSession]);

  // Personal flashcard sets for saving words
  useEffect(() => {
    if (!isAuthenticated) return;
    api
      .get("/student/flashcards/sets")
      .then((res) => {
        const all = (res.data.data ?? []) as FlashcardSet[];
        setPersonalSets(all.filter((s) => !s.isSystem));
      })
      .catch(() => {});
  }, [isAuthenticated]);

  // Focus input when moving to another sentence
  useEffect(() => {
    if (stage === "PRACTICE") inputRef.current?.focus();
  }, [idx, stage]);

  const stopPlaying = useCallback(() => {
    stopSpeech();
    if (ttsTimerRef.current) window.clearTimeout(ttsTimerRef.current);
    const audio = audioRef.current;
    if (audio) audio.pause();
    stopAtRef.current = null;
    setPlaying(false);
    setPlayingAll(false);
  }, []);

  const playCurrent = useCallback(() => {
    if (!current) return;
    if (playing) {
      stopPlaying();
      return;
    }
    if (hasRealAudio && audioRef.current) {
      const audio = audioRef.current;
      audio.playbackRate = speed;
      stopAtRef.current = current.endTime > current.startTime ? current.endTime : null;
      try {
        audio.currentTime = current.startTime;
      } catch {
        // metadata chưa load xong — bỏ qua seek
      }
      void audio.play().catch(() => toast.error("Không phát được audio, vui lòng thử lại."));
      setPlaying(true);
    } else {
      setPlaying(true);
      speakText(current.sentence, speed, () => setPlaying(false), detail?.ttsVoice);
      const estimateMs = (tokenize(current.sentence).length * 380) / speed + 800;
      if (ttsTimerRef.current) window.clearTimeout(ttsTimerRef.current);
      ttsTimerRef.current = window.setTimeout(() => setPlaying(false), estimateMs);
    }
  }, [current, playing, hasRealAudio, speed, stopPlaying, detail?.ttsVoice]);

  // Phím Ctrl để nghe lại câu hiện tại (không giới hạn số lần) — giống DailyDictation
  useEffect(() => {
    if (stage !== "PRACTICE") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Control" && !e.repeat && !saveTarget) {
        e.preventDefault();
        playCurrent();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stage, playCurrent, saveTarget]);

  const changeSpeed = (rate: number) => {
    setSpeed(rate);
    if (!playing) return;
    if (hasRealAudio && audioRef.current) {
      audioRef.current.playbackRate = rate;
    } else if (current) {
      speakText(current.sentence, rate, () => setPlaying(false), detail?.ttsVoice);
    }
  };

  const playWord = (text: string) => {
    speakText(text, 1);
  };

  // Nghe trọn bài bằng TTS (nối từng câu) — cho bài chưa có audio thật
  const playAllTts = () => {
    if (playingAll) {
      stopPlaying();
      return;
    }
    setPlayingAll(true);
    playAllIdxRef.current = 0;
    const speakAt = (i: number) => {
      if (i >= sentences.length) {
        setPlayingAll(false);
        return;
      }
      playAllIdxRef.current = i;
      speakText(sentences[i].sentence, speed, () => speakAt(i + 1), detail?.ttsVoice);
    };
    speakAt(0);
  };

  const goNext = useCallback(() => {
    setLookupWord(null);
    setIdx((i) => (i >= sentences.length - 1 ? i : i + 1));
  }, [sentences.length]);

  const goPrev = () => {
    setLookupWord(null);
    setIdx((i) => Math.max(0, i - 1));
  };

  const jumpTo = (i: number) => {
    setLookupWord(null);
    setIdx(i);
  };

  const finishLesson = useCallback(() => {
    setStage("DONE");
  }, []);

  const restartLesson = () => {
    if (isAuthenticated) {
      dictationService.saveProgress(dictationId, 0, true).catch(() => {});
    }
    resetSession();
  };

  // Gõ tiếp ==> ẩn gợi ý + bỏ gạch chân, quay về trạng thái sạch như lúc đầu.
  // Câu đã hoàn thành mà gõ lại (sửa/xóa) ==> revert về pending để làm lại bình thường.
  const handleInputChange = (value: string) => {
    if (!current) return;
    setAnswers((prev) => ({ ...prev, [current.id]: value }));
    setDiffs((prev) => {
      if (!(current.id in prev)) return prev;
      const next = { ...prev };
      delete next[current.id];
      return next;
    });
    if (status[current.id] === "correct") {
      setStatus((prev) => ({ ...prev, [current.id]: "pending" }));
      setLookupWord(null);
    }
    setScrollX(inputRef.current?.scrollLeft ?? 0);
  };

  const checkCurrent = useCallback(() => {
    if (!current) return;
    const text = (answers[current.id] ?? "").trim();
    if (!text) {
      toast.info("Hãy gõ lại câu bạn nghe được trước khi kiểm tra.");
      return;
    }
    const diff = diffSentence(text, current.sentence);
    setDiffs((prev) => ({ ...prev, [current.id]: diff }));

    if (isDiffCorrect(diff)) {
      setStatus((prev) => ({ ...prev, [current.id]: "correct" }));
      if (isAuthenticated) {
        dictationService.saveProgress(dictationId, idx + 1).catch(() => {});
      }
      if (advanceTimerRef.current) window.clearTimeout(advanceTimerRef.current);
      const fromIdx = idx;
      advanceTimerRef.current = window.setTimeout(() => {
        // Người dùng đã chuyển câu khác (vd quay lại) => không tự nhảy nữa
        if (idxRef.current !== fromIdx) return;
        if (fromIdx < sentences.length - 1) {
          goNext();
        } else {
          finishLesson();
        }
      }, 1000);
    } else {
      // Gợi ý từng từ: hiện các từ đúng và LỘ LUÔN từ đúng tại vị trí sai đầu tiên
      // (người dùng nghe mãi không ra vẫn có đáp án của từ đó), các từ sau hiển thị dạng *
      const firstWrongReveal =
        diff.wrongTargetIdx.length > 0
          ? diff.wrongTargetIdx[0] + 1
          : targetWordCountOf(current.sentence);
      setRevealUpto((prev) => ({
        ...prev,
        [current.id]: Math.max(prev[current.id] ?? 0, firstWrongReveal),
      }));
    }
  }, [current, answers, idx, sentences.length, goNext, finishLesson, isAuthenticated, dictationId]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (!current) return;
    if (status[current.id] === "correct") {
      if (idx < sentences.length - 1) goNext();
      else finishLesson();
      return;
    }
    checkCurrent();
  };

  const openSaveWord = (
    term: string,
    sentence: string,
    extra?: { definition?: string; pronunciation?: string },
  ) => {
    if (!isAuthenticated) {
      toast("Đăng nhập để lưu từ vào Flashcard");
      return;
    }
    setSaveTarget({ term, sentence, ...extra });
  };

  // Lưu nhanh từ bất kỳ (kể cả khi chưa mở panel tra từ): tự lấy phiên âm & nghĩa
  const openSaveWordWithDictionary = async (term: string, sentence: string) => {
    if (!isAuthenticated) {
      toast("Đăng nhập để lưu từ vào Flashcard");
      return;
    }
    const clean = normalizeWord(term);
    if (!clean) return;
    const tid = toast.loading(`Đang lấy phiên âm & nghĩa của "${clean}"...`);
    try {
      const info = await lookupDictionary(clean);
      if (info) {
        toast.success("Đã điền sẵn phiên âm & nghĩa", { id: tid });
        setSaveTarget({ term: clean, sentence, ...dictionarySuggestion(info) });
      } else {
        toast("Không tra được từ điển — bạn tự điền phiên âm/nghĩa nhé", { id: tid });
        setSaveTarget({ term: clean, sentence });
      }
    } catch {
      toast.error("Lỗi tra từ điển — bạn tự điền phiên âm/nghĩa nhé", { id: tid });
      setSaveTarget({ term: clean, sentence });
    }
  };

  const handleSaveCard = async (data: {
    setId?: number;
    term: string;
    definition: string;
    pronunciation?: string;
    exampleSentence?: string;
    exampleTranslation?: string;
  }) => {
    await api.post("/student/flashcards", data);
    setSavedWords((prev) => new Set(prev).add(normalizeWord(data.term)));
    toast.success(`Đã lưu "${data.term}" vào Flashcard`);
  };

  // ---------- render helpers ----------

  const quickLinks = (onDoneScreen: boolean) => (
    <section
      className={`rounded-3xl border border-border bg-card p-5 shadow-sm ${onDoneScreen ? "" : "mt-6"}`}
    >
      <div className="flex items-center gap-2">
        <SkipForward className="size-4 text-primary" />
        <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
          Quick links
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-3">
        {onPrevLesson && prevLessonTitle && (
          <Button variant="outline" className="gap-2 rounded-xl font-bold" onClick={onPrevLesson}>
            <ChevronLeft className="size-4" />
            Bài trước: {prevLessonTitle.length > 32 ? `${prevLessonTitle.slice(0, 32)}…` : prevLessonTitle}
          </Button>
        )}
        {onNextLesson && nextLessonTitle && (
          <Button variant="outline" className="gap-2 rounded-xl font-bold" onClick={onNextLesson}>
            Bài tiếp theo: {nextLessonTitle.length > 32 ? `${nextLessonTitle.slice(0, 32)}…` : nextLessonTitle}
            <ChevronRight className="size-4" />
          </Button>
        )}
        {!onPrevLesson && !onNextLesson && (
          <p className="text-sm font-semibold text-muted-foreground">
            Đây là bài nghe cuối cùng trong danh sách.
          </p>
        )}
      </div>
    </section>
  );

  const transcriptSection = (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
      <button
        type="button"
        onClick={() => setTranscriptOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2"
        title={transcriptOpen ? "Thu gọn transcript" : "Mở transcript để kiểm tra lại"}
      >
        <span className="flex items-center gap-2">
          <FileText className="size-4 text-primary" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
            Full audio &amp; plain transcript
          </span>
        </span>
        <span className="flex items-center gap-1.5 text-xs font-bold text-primary">
          {transcriptOpen ? "Thu gọn" : "Xem lại"}
          {transcriptOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </span>
      </button>

      {transcriptOpen && (
        <div className="mt-4 space-y-2 animate-in fade-in-0 duration-200">
          {hasRealAudio ? (
            <audio src={audioSrc ?? undefined} controls className="mb-3 w-full" style={{ height: 38 }} />
          ) : (
            <div className="mb-3 flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                className="gap-2 rounded-xl font-bold"
                onClick={playAllTts}
              >
                {playingAll ? (
                  <>
                    <Square className="size-3.5 fill-current" />
                    Dừng nghe trọn bài
                  </>
                ) : (
                  <>
                    <Headphones className="size-3.5" />
                    Nghe trọn bài
                  </>
                )}
              </Button>
              <span className="text-xs font-semibold text-muted-foreground">
                Giọng đọc TTS · Tốc độ {speed}x
              </span>
            </div>
          )}
          <p className="text-xs font-semibold text-muted-foreground">
            Nhấn vào một từ trong transcript để tra phiên âm, nghĩa và lưu vào Flashcard.
          </p>
          {sentences.map((s, i) => {
            const active = transcriptLookup?.sentenceId === s.id ? transcriptLookup.word : null;
            return (
              <div
                key={s.id}
                className="flex items-start gap-3 rounded-xl border border-border/50 p-3 text-sm"
              >
                <span className="mt-0.5 text-xs font-extrabold text-muted-foreground">{i + 1}.</span>
                <div className="flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-1 gap-y-1">
                    {tokenize(s.sentence).map((raw, wi) => {
                      const clean = normalizeWord(raw);
                      if (!clean) {
                        return (
                          <span key={wi} className="font-semibold text-foreground">
                            {raw}
                          </span>
                        );
                      }
                      const isActive = active === clean;
                      return (
                        <button
                          key={wi}
                          type="button"
                          onClick={() =>
                            setTranscriptLookup(isActive ? null : { sentenceId: s.id, word: clean })
                          }
                          className={
                            isActive
                              ? "rounded-md bg-primary/15 px-1 font-semibold text-primary ring-1 ring-primary/40"
                              : "rounded-md px-1 font-semibold text-foreground hover:bg-primary/10 hover:text-primary"
                          }
                          title="Tra phiên âm & nghĩa, lưu vào Flashcard"
                        >
                          {raw}
                        </button>
                      );
                    })}
                  </div>
                  {s.translation && (
                    <p className="mt-0.5 text-xs text-muted-foreground">{s.translation}</p>
                  )}
                  {active && (
                    <WordLookup
                      key={`${s.id}-${active}`}
                      word={active}
                      saved={savedWords.has(active)}
                      onSpeak={playWord}
                      onSave={(payload) => openSaveWord(payload.term, s.sentence, payload)}
                      onClose={() => setTranscriptLookup(null)}
                    />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => playWord(s.sentence)}
                  className="rounded-full p-1.5 text-primary hover:bg-primary/10"
                  title="Nghe cả câu"
                >
                  <Headphones className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  // ---------- render ----------

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-border bg-card py-24 text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
        <span className="ml-3 text-sm font-bold">Đang tải bài nghe...</span>
      </div>
    );
  }

  if (loadError || !detail) {
    return (
      <div className="rounded-3xl border border-border bg-card p-8 text-center">
        <Headphones className="mx-auto size-10 text-muted-foreground" />
        <h3 className="mt-4 text-lg font-extrabold text-foreground">{loadError ?? "Bài nghe không tồn tại"}</h3>
        <Button variant="outline" className="mt-4 gap-2 font-bold" onClick={onExit}>
          <ChevronLeft className="size-4" />
          Quay lại danh sách
        </Button>
      </div>
    );
  }

  if (sentences.length === 0) {
    return (
      <div className="rounded-3xl border border-border bg-card p-8 text-center">
        <FileText className="mx-auto size-10 text-muted-foreground" />
        <h3 className="mt-4 text-lg font-extrabold text-foreground">Bài nghe này chưa có câu nào</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Giảng viên cần bổ sung nội dung câu cho bài nghe trước khi luyện tập.
        </p>
        <Button variant="outline" className="mt-4 gap-2 font-bold" onClick={onExit}>
          <ChevronLeft className="size-4" />
          Quay lại danh sách
        </Button>
      </div>
    );
  }

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xl font-black text-foreground sm:text-2xl">{detail.title}</span>
        <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold text-muted-foreground">
          {sentences.length} câu · Luyện nghe tự do, không chấm điểm
        </span>
      </div>
      <Button variant="ghost" className="gap-2 font-bold" onClick={onExit}>
        <ChevronLeft className="size-4" />
        Danh sách bài nghe
      </Button>
    </div>
  );

  const saveModal = saveTarget ? (
    <AddCardModal
      isOpen
      onClose={() => setSaveTarget(null)}
      onSubmit={handleSaveCard}
      personalSets={personalSets}
      initialTerm={saveTarget.term}
      initialSentence={saveTarget.sentence}
      initialDefinition={saveTarget.definition}
      initialPronunciation={saveTarget.pronunciation}
    />
  ) : null;

  if (stage === "DONE") {
    return (
      <div className="space-y-6">
        {hasRealAudio && (
          <audio ref={audioRef} src={audioSrc ?? undefined} preload="none" className="hidden" />
        )}
        {header}

        <section className="rounded-3xl border border-border bg-gradient-to-r from-primary/10 via-card to-card p-6 text-center shadow-sm sm:p-10">
          <Award className="mx-auto size-12 text-primary" />
          <h2 className="mt-4 text-2xl font-black text-foreground">
            Bạn đã hoàn thành bài nghe này!
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Hãy nghe lại toàn bài và đọc transcript để củng cố trí nhớ.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button className="gap-2 rounded-xl font-bold" onClick={restartLesson}>
              <RefreshCw className="size-4" />
              Làm lại từ đầu
            </Button>
            <Button variant="outline" className="gap-2 rounded-xl font-bold" onClick={onExit}>
              <ChevronLeft className="size-4" />
              Về danh sách
            </Button>
          </div>
        </section>

        {quickLinks(true)}
        {transcriptSection}
        {saveModal}
      </div>
    );
  }

  // ----- PRACTICE -----
  const inputValue = current ? answers[current.id] ?? "" : "";
  const currentStatus = current ? status[current.id] ?? "pending" : "pending";
  const diff = current ? diffs[current.id] : undefined;
  const showIncorrect = currentStatus === "pending" && !!diff && !isDiffCorrect(diff);

  // Mirror overlay: gạch chân đỏ NGAY TRONG Ô NHẬP tại các từ người dùng gõ sai
  const wrongUserIdxSet = new Set(diff?.wrongUserIdx ?? []);
  const mirrorParts: { key: number; text: string; wrong: boolean }[] = [];
  const parts = inputValue.split(/(\s+)/);
  for (let pi = 0, textIdx = 0; pi < parts.length; pi += 1) {
    const part = parts[pi];
    if (part && !/^\s+$/.test(part)) {
      mirrorParts.push({ key: pi, text: part, wrong: wrongUserIdxSet.has(textIdx) });
      textIdx += 1;
    } else {
      mirrorParts.push({ key: pi, text: part, wrong: false });
    }
  }

  // Gợi ý từng từ: hiện tối đa đến từ sai đầu tiên, các từ sau hiển thị dạng * để tự nghe lại
  const targetWords = current ? tokenize(current.sentence) : [];
  const firstWrongTargetIdx = diff && diff.wrongTargetIdx.length > 0 ? diff.wrongTargetIdx[0] : -1;
  const revealed = current ? revealUpto[current.id] ?? 0 : 0;
  const wrongTargetSet = new Set(diff?.wrongTargetIdx ?? []);

  return (
    <div className="space-y-6">
      {hasRealAudio && (
        <audio
          ref={audioRef}
          src={audioSrc ?? undefined}
          preload="auto"
          onTimeUpdate={() => {
            const audio = audioRef.current;
            if (audio && stopAtRef.current != null && audio.currentTime >= stopAtRef.current - 0.05) {
              audio.pause();
              stopAtRef.current = null;
              setPlaying(false);
            }
          }}
          onEnded={() => {
            stopAtRef.current = null;
            setPlaying(false);
          }}
          className="hidden"
        />
      )}

      {header}

      {resumeNotice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 px-5 py-3 text-sm font-semibold text-foreground">
          <span>{resumeNotice}</span>
          <button
            type="button"
            onClick={() => setResumeNotice(null)}
            className="text-muted-foreground hover:text-foreground"
            title="Đóng thông báo"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Sentence workspace */}
      <section className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold text-primary">
            Câu {idx + 1} / {sentences.length}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => openSaveWord("", current?.sentence ?? "")}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-xs font-extrabold text-primary transition-colors hover:bg-primary/10"
              title="Gặp từ mới? Lưu ngay vào Flashcard"
            >
              <BookmarkPlus className="size-3.5" />
              Lưu từ vựng
            </button>
            <span className="text-xs font-bold text-muted-foreground">
              Đã hoàn thành: {doneCount}/{sentences.length}
            </span>
          </div>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${(doneCount / sentences.length) * 100}%` }}
          />
        </div>

        {/* Listen area */}
        <div className="mt-6 rounded-3xl border border-primary/20 bg-primary/5 p-5 text-center sm:p-6">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={playCurrent}
              className={`flex size-16 items-center justify-center rounded-full shadow-md transition-all ${
                playing
                  ? "bg-rose-500 text-white hover:bg-rose-600"
                  : "bg-primary text-primary-foreground hover:opacity-90"
              }`}
              title={playing ? "Dừng phát" : "Nghe câu này (hoặc nhấn phím Ctrl)"}
            >
              {playing ? <Square className="size-7 fill-current" /> : <Headphones className="size-7" />}
            </button>
            <div className="text-left">
              <p className="flex items-center gap-1.5 text-sm font-extrabold text-foreground">
                <Keyboard className="size-4 text-primary" />
                Nhấn Ctrl hoặc bấm nút để nghe câu
              </p>
              <p className="text-xs font-semibold text-muted-foreground">
                Nghe không giới hạn số lần — nghe bao nhiêu tùy bạn
              </p>
            </div>
            <Popover>
              <PopoverTrigger
                className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm font-bold text-foreground transition-colors hover:border-primary/40"
                title="Chọn tốc độ nghe"
              >
                <Gauge className="size-4 text-primary" />
                Tốc độ {speed}x
                <ChevronDown className="size-4 text-muted-foreground" />
              </PopoverTrigger>
              <PopoverContent align="end" className="w-64">
                <p className="px-1 pb-1 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground">
                  Tốc độ nghe — mặc định 1x
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {SPEEDS.map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => changeSpeed(rate)}
                      className={`rounded-xl px-2 py-2 text-sm font-bold transition-all ${
                        speed === rate
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </div>
          {!hasRealAudio && (
            <p className="mt-3 text-xs font-semibold text-muted-foreground">
              Bài này dùng giọng đọc máy (TTS) — bạn không cần tệp audio vẫn luyện được bình thường.
            </p>
          )}
        </div>

        {/* Hint mode selector */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
            Gợi ý khi sai:
          </span>
          <button
            type="button"
            onClick={() => setHintMode("WORD")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all ${
              hintMode === "WORD"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-card text-muted-foreground hover:border-primary/40"
            }`}
          >
            Hiện từng từ
          </button>
          <button
            type="button"
            onClick={() => setHintMode("SENTENCE")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all ${
              hintMode === "SENTENCE"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-card text-muted-foreground hover:border-primary/40"
            }`}
          >
            Hiển thị nguyên câu
          </button>
        </div>

        {/* Input: luôn hiển thị — câu đã làm hiện lại nguyên văn trong ô, có thể sửa/xóa làm lại */}
        <div className="mt-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div
              className={
                currentStatus === "correct"
                  ? "relative h-12 min-w-0 flex-1 rounded-2xl border-2 border-emerald-400 bg-emerald-50/40 shadow-sm dark:border-emerald-500/50 dark:bg-emerald-500/5"
                  : "relative h-12 min-w-0 flex-1 rounded-2xl border border-input bg-card shadow-sm transition-colors focus-within:border-primary"
              }
            >
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 flex items-center overflow-hidden px-4 text-base font-semibold leading-normal"
              >
                <span
                  className="whitespace-pre"
                  style={{ transform: `translateX(-${scrollX}px)` }}
                >
                  {mirrorParts.map((p) => (
                    <span
                      key={p.key}
                      className={
                        p.wrong
                          ? "text-transparent underline decoration-rose-500 decoration-wavy decoration-2 underline-offset-4"
                          : "text-transparent"
                      }
                    >
                      {p.text}
                    </span>
                  ))}
                </span>
              </div>
              <input
                ref={inputRef}
                value={inputValue}
                onChange={(e) => handleInputChange(e.target.value)}
                onKeyDown={handleKeyDown}
                onScroll={(e) => setScrollX((e.target as HTMLInputElement).scrollLeft)}
                placeholder="Gõ lại câu bạn nghe được... (Enter để kiểm tra)"
                className="absolute inset-0 h-full w-full rounded-2xl bg-transparent px-4 text-base font-semibold leading-normal outline-none"
              />
              {currentStatus === "correct" && (
                <span className="absolute -top-2.5 right-3 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                  <Check className="size-3" />
                  Đã chép đúng
                </span>
              )}
            </div>
            <Button
              onClick={checkCurrent}
              disabled={!inputValue.trim()}
              size="lg"
              className="gap-2 rounded-2xl px-6 font-extrabold"
            >
              <Check className="size-4" />
              {currentStatus === "correct" ? "Kiểm tra lại" : "Kiểm tra"}
            </Button>
          </div>

          <p className="mt-2 text-xs font-semibold text-muted-foreground">
            Gặp từ mới khi nghe? Bấm biểu tượng <BookmarkPlus className="inline size-3.5 align-text-bottom" />{" "}
            cạnh từ (hoặc nút <strong className="text-primary">Lưu từ vựng</strong> ở góc phải) —
            hệ thống tự lấy phiên âm &amp; nghĩa để điền sẵn (cần đăng nhập).
          </p>

          {currentStatus === "correct" && (
            <div className="mt-4 rounded-2xl border border-emerald-300/60 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <p className="flex items-center gap-1.5 text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                <Check className="size-4" />
                Chính xác! Bạn có thể sửa hoặc xóa câu trong ô nhập để nghe và làm lại.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-2 text-lg font-bold leading-relaxed">
                {targetWords.map((word, wi) => {
                  const clean = normalizeWord(word);
                  const isActive = !!clean && lookupWord === clean;
                  const isSaved = !!clean && savedWords.has(clean);
                  return (
                    <span key={`${word}-${wi}`} className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => clean && setLookupWord(isActive ? null : clean)}
                        className={
                          isActive
                            ? "rounded-lg bg-primary/15 px-1.5 py-0.5 text-primary ring-1 ring-primary/40"
                            : "rounded-lg px-1.5 py-0.5 text-foreground hover:bg-primary/10 hover:text-primary"
                        }
                        title="Nhấn để xem phiên âm & nghĩa của từ"
                      >
                        {word}
                      </button>
                      <button
                        type="button"
                        onClick={() => openSaveWordWithDictionary(clean || word, current!.sentence)}
                        className={
                          isSaved
                            ? "text-emerald-600 hover:text-emerald-500"
                            : "text-muted-foreground/50 hover:text-primary"
                        }
                        title={
                          isSaved
                            ? "Đã lưu vào Flashcard"
                            : "Lưu vào Flashcard (tự lấy phiên âm & nghĩa)"
                        }
                      >
                        <BookmarkPlus className="size-3.5" />
                      </button>
                    </span>
                  );
                })}
              </div>

              {current?.translation && (
                <p className="mt-3 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                  Nghĩa tiếng Việt: {current.translation}
                </p>
              )}
              <p className="mt-1.5 text-xs font-semibold text-muted-foreground">
                Nhấn vào một từ để xem phiên âm IPA, nghĩa và lưu vào Flashcard — hoặc bấm biểu
                tượng <BookmarkPlus className="inline size-3.5 align-text-bottom" /> để lưu nhanh
                (tự điền phiên âm &amp; nghĩa).
              </p>

              {lookupWord && current && (
                <WordLookup
                  key={lookupWord}
                  word={lookupWord}
                  saved={savedWords.has(normalizeWord(lookupWord))}
                  onSpeak={playWord}
                  onSave={(payload) => openSaveWord(payload.term, current.sentence, payload)}
                  onClose={() => setLookupWord(null)}
                />
              )}
            </div>
          )}
        </div>

        {/* Incorrect banner + hints — khu vực cao độ cố định, không co giãn khi gõ */}
        <div className="mt-4 h-[230px] overflow-y-auto">
          {showIncorrect ? (
          <div className="flex h-full flex-col gap-4 rounded-2xl border border-rose-200 bg-rose-50/60 p-5 animate-in fade-in-0 duration-200 dark:border-rose-500/30 dark:bg-rose-500/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                <X className="size-4" />
                Incorrect — từ sai đang bị gạch chân đỏ trong ô nhập
              </p>
              <button
                type="button"
                onClick={() => current && playWord(current.sentence)}
                className="flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
              >
                <Headphones className="size-3.5" />
                Nghe lại câu
              </button>
            </div>

            {hintMode === "WORD" ? (
              <div className="rounded-xl border border-rose-200/70 bg-card p-4 dark:border-rose-500/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                    Gợi ý từng từ — từ sai đầu tiên đã hiện (màu cam), các từ sau là *
                  </span>
                  {revealed < targetWords.length && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-lg text-xs font-bold"
                      onClick={() =>
                        setRevealUpto((prev) => ({
                          ...prev,
                          [current!.id]: Math.min((prev[current!.id] ?? 0) + 1, targetWords.length),
                        }))
                      }
                    >
                      Gợi ý thêm 1 từ
                    </Button>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {targetWords.map((word, wi) => {
                    if (wi < revealed) {
                      const wasWrong = wrongTargetSet.has(wi);
                      const clean = normalizeWord(word);
                      const isSaved = !!clean && savedWords.has(clean);
                      const isActive = !!clean && lookupWord === clean;
                      return (
                        <span
                          key={`${word}-${wi}`}
                          className={
                            wasWrong
                              ? "inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-1.5 text-sm font-black text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                              : "inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1.5 text-sm font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                          }
                          title={wasWrong ? "Từ sai đã được gợi ý" : "Từ này bạn đã gõ đúng"}
                        >
                          <button
                            type="button"
                            onClick={() => clean && setLookupWord(isActive ? null : clean)}
                            className={`inline-flex items-center gap-1 rounded px-0.5 ${isActive ? "underline" : ""}`}
                            title="Xem phiên âm & nghĩa"
                          >
                            {!wasWrong && <Check className="size-3" />}
                            {word}
                          </button>
                          <button
                            type="button"
                            onClick={() => playWord(clean || word)}
                            className={
                              wasWrong
                                ? "text-amber-600 hover:text-amber-800"
                                : "text-emerald-600 hover:text-emerald-800"
                            }
                            title="Nghe phát âm từ này"
                          >
                            <Headphones className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openSaveWordWithDictionary(clean || word, current!.sentence)}
                            className={
                              isSaved
                                ? "text-emerald-600 hover:text-emerald-500"
                                : wasWrong
                                  ? "text-amber-600 hover:text-amber-800"
                                  : "text-emerald-600 hover:text-emerald-800"
                            }
                            title={
                              isSaved
                                ? "Đã lưu vào Flashcard"
                                : "Lưu vào Flashcard (tự lấy phiên âm & nghĩa)"
                            }
                          >
                            <BookmarkPlus className="size-3.5" />
                          </button>
                        </span>
                      );
                    }
                    const mask = "*".repeat(Math.min(Math.max(word.length, 3), 14));
                    return (
                      <span
                        key={`mask-${wi}`}
                        className="inline-block rounded-full border border-dashed border-border bg-muted/40 px-3 py-1.5 font-mono text-sm font-black tracking-widest text-muted-foreground/70"
                        title="Từ chưa gợi ý — bấm 'Gợi ý thêm 1 từ'"
                      >
                        {mask}
                      </span>
                    );
                  })}
                  {lookupWord && current && (
                    <div className="w-full">
                      <WordLookup
                        key={lookupWord}
                        word={lookupWord}
                        saved={savedWords.has(lookupWord)}
                        onSpeak={playWord}
                        onSave={(payload) => openSaveWord(payload.term, current.sentence, payload)}
                        onClose={() => setLookupWord(null)}
                      />
                    </div>
                  )}
                  {firstWrongTargetIdx === -1 && diff && diff.wrongUserIdx.length > 0 && (
                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                      Bạn đang gõ thừa từ (gạch chân đỏ trong ô nhập) — hãy xóa và gõ lại.
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-rose-200/70 bg-card p-4 dark:border-rose-500/20">
                <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                  Gợi ý — hiển thị nguyên câu
                </span>
                <div className="mt-2">
                  <DiffView tokens={diff!.tokens} size="sm" />
                </div>
                {current?.translation && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    <strong>Dịch nghĩa:</strong> {current.translation}
                  </p>
                )}
              </div>
            )}

            <p className="text-xs font-semibold text-muted-foreground">
              Gõ tiếp vào ô nhập để ẩn gợi ý và thử lại — tiếp tục đến khi chính xác.
            </p>
          </div>
          ) : (
            <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-border/50 bg-muted/20">
              <p className="px-4 text-center text-xs font-semibold text-muted-foreground">
                Khu vực gợi ý — khi kết quả là &quot;Incorrect&quot;, gợi ý từng từ / nguyên câu sẽ
                hiển thị tại đây mà không làm thay đổi kích thước khung.
              </p>
            </div>
          )}
        </div>

        {/* Sentence navigation */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
          <div className="flex gap-3">
            <Button variant="outline" onClick={goPrev} disabled={idx === 0} className="gap-2 rounded-xl font-bold">
              <ChevronLeft className="size-4" />
              Câu trước
            </Button>
            {idx < sentences.length - 1 ? (
              <Button variant="outline" onClick={goNext} className="gap-2 rounded-xl font-bold">
                Câu tiếp theo
                <ChevronRight className="size-4" />
              </Button>
            ) : (
              <Button onClick={finishLesson} className="gap-2 rounded-xl font-bold">
                <Check className="size-4" />
                Hoàn thành bài nghe
              </Button>
            )}
          </div>
          {doneCount === sentences.length && (
            <span className="text-xs font-bold text-emerald-600">
              Đã hoàn thành toàn bộ bài nghe!
            </span>
          )}
        </div>
      </section>

      {/* Sentence navigator */}
      <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <FileText className="size-4 text-primary" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
            Tiến trình từng câu
          </span>
        </div>
        <div className="mt-4 grid grid-cols-6 gap-2 sm:grid-cols-10">
          {sentences.map((s, i) => {
            const isCurrent = i === idx;
            const isCorrect = status[s.id] === "correct";
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => jumpTo(i)}
                title={`Câu ${i + 1}`}
                className={`flex size-10 items-center justify-center rounded-xl text-sm font-extrabold transition-all ${
                  isCurrent
                    ? "bg-primary text-primary-foreground shadow-sm ring-2 ring-primary/30"
                    : isCorrect
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      : (answers[s.id] ?? "").trim()
                        ? "bg-muted text-foreground/70 ring-1 ring-amber-300/60"
                        : "bg-muted text-muted-foreground hover:bg-muted/70"
                }`}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] font-semibold text-muted-foreground">
          Xanh: chép đúng · Viền vàng: đang gõ dở
        </p>
      </section>

      {transcriptSection}

      {quickLinks(false)}

      {saveModal}
    </div>
  );
}
