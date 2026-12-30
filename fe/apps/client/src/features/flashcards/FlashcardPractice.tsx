import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  BookOpen,
  Check,
  ChevronRight,
  Flame,
  FolderPlus,
  Layers3,
  Library,
  Play,
  PlusCircle,
  RotateCcw,
  Sparkles,
  Trash2,
  UserCheck,
  Volume2,
} from "lucide-react";
import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import { api, logout } from "@/shared/lib/axios";
import { useAuth } from "@/features/auth/hooks/use-auth";
import type { Flashcard, FlashcardSet, Rating, TodayResponse } from "./types";
import { DeckStudyModal } from "./components/DeckStudyModal";
import { DeckDetailModal } from "./components/DeckDetailModal";
import { CreateSetModal } from "./components/CreateSetModal";
import { AddCardModal } from "./components/AddCardModal";

const RATINGS: { value: Rating; label: string; hint: string; className: string }[] = [
  { value: "AGAIN", label: "Chưa nhớ", hint: "10 phút", className: "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100" },
  { value: "HARD", label: "Khó", hint: "Ôn sớm", className: "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100" },
  { value: "GOOD", label: "Đã nhớ", hint: "Ôn sau", className: "border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100" },
  { value: "EASY", label: "Dễ", hint: "Ôn xa hơn", className: "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100" },
];

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/[.,;:!?"'()]/g, "").replace(/\s+/g, " ");
}

export function FlashcardPractice() {
  const { isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<"PRESET" | "PERSONAL" | "DAILY">("PRESET");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  // Daily SRS State
  const [session, setSession] = useState<TodayResponse | null>(null);
  const [sets, setSets] = useState<FlashcardSet[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [studyModalOpen, setStudyModalOpen] = useState(false);
  const [activeStudySet, setActiveStudySet] = useState<FlashcardSet | null>(null);
  const [studyCards, setStudyCards] = useState<Flashcard[]>([]);

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailSet, setDetailSet] = useState<FlashcardSet | null>(null);
  const [detailCards, setDetailCards] = useState<Flashcard[]>([]);

  const [createSetModalOpen, setCreateSetModalOpen] = useState(false);
  const [addCardModalOpen, setAddCardModalOpen] = useState(false);

  const loadData = async (cram = false) => {
    setLoading(true);
    try {
      const todayUrl = cram ? "/student/flashcards/today?mode=cram" : "/student/flashcards/today";
      const [todayRes, setsRes] = await Promise.all([
        api.get(todayUrl),
        api.get("/student/flashcards/sets"),
      ]);
      setSession(todayRes.data.data);
      setSets(setsRes.data.data);
      setIndex(0);
      setAnswer("");
      setRevealed(false);
    } finally {
      setLoading(false);
    }
  };

  // Tài khoản khách chỉ xem được thư viện bộ thẻ hệ thống (không có SRS/tiến trình).
  const loadGuestSets = async () => {
    setLoading(true);
    try {
      const setsRes = await api.get("/student/flashcards/sets");
      setSets(setsRes.data.data ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      void loadData();
    } else {
      void loadGuestSets();
    }
  }, [isAuthenticated]);

  const presetSets = useMemo(
    () => sets.filter((s) => s.isSystem),
    [sets],
  );

  const personalSets = useMemo(
    () => sets.filter((s) => !s.isSystem),
    [sets],
  );

  const filteredPresetSets = useMemo(() => {
    if (categoryFilter === "ALL") return presetSets;
    return presetSets.filter((s) => s.category === categoryFilter);
  }, [presetSets, categoryFilter]);

  // Daily review card
  const card = session?.cards[index];
  const progress = session?.cards.length
    ? Math.round(((index + (revealed ? 1 : 0)) / session.cards.length) * 100)
    : 0;

  const isCorrect = useMemo(
    () => !!card && normalize(answer) === normalize(card.term),
    [answer, card],
  );

  const speak = (term?: string) => {
    const text = term || card?.term;
    if (!text || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";
    window.speechSynthesis.speak(speech);
  };

  const rate = async (rating: Rating) => {
    if (!card) return;
    setSaving(true);
    try {
      const response = await api.post("/student/flashcards/reviews", { flashcardId: card.id, rating });
      if (response.data.data?.requiresLogin) {
        logout();
        return;
      }
      setIndex((current) => current + 1);
      setAnswer("");
      setRevealed(false);
    } finally {
      setSaving(false);
    }
  };

  // Actions on Sets
  const handleOpenStudy = async (targetSet: FlashcardSet) => {
    try {
      const res = await api.get(`/student/flashcards/sets/${targetSet.id}/practice`);
      setActiveStudySet(targetSet);
      setStudyCards(res.data.data.cards);
      setStudyModalOpen(true);
    } catch {
      // fallback
    }
  };

  const handleOpenDetail = async (targetSet: FlashcardSet) => {
    try {
      const res = await api.get(`/student/flashcards/sets/${targetSet.id}`);
      setDetailSet(res.data.data.set);
      setDetailCards(res.data.data.cards);
      setDetailModalOpen(true);
    } catch {
      // fallback
    }
  };

  const handleCreateSet = async (data: { title: string; description?: string; level?: string }) => {
    await api.post("/student/flashcards/sets", data);
    await loadData();
    setActiveTab("PERSONAL");
  };

  const handleDeleteSet = async (setId: number) => {
    if (!window.confirm("Bạn có chắc chắn muốn xóa bộ thẻ cá nhân này không?")) return;
    await api.delete(`/student/flashcards/sets/${setId}`);
    await loadData();
  };

  const handleAddCard = async (data: any) => {
    await api.post("/student/flashcards", data);
    await loadData();
  };

  const handleDeleteCard = async (cardId: number) => {
    await api.delete(`/student/flashcards/${cardId}`);
    if (detailSet) {
      await handleOpenDetail(detailSet);
    }
    await loadData();
  };

  // Tài khoản khách: xem trước thư viện bộ thẻ chủ đề; bấm "Học ngay" → yêu cầu đăng nhập
  // (tiến độ ôn tập/lưu thẻ là dữ liệu riêng theo từng tài khoản).
  if (!isAuthenticated) {
    const loginUrl = `/student/login?redirect=${encodeURIComponent("/practice/flashcards")}`;
    return (
      <div className="space-y-6">
        {/* Top banner & CTA đăng nhập */}
        <div className="flex flex-col gap-5 rounded-3xl border border-border bg-gradient-to-r from-primary/10 via-card to-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-primary">
              <Sparkles className="size-3.5" />
              Học & Ôn từ vựng thông minh
            </span>
            <h2 className="mt-2 text-2xl font-black text-foreground sm:text-3xl">
              Trung tâm Flashcard
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Xem trước các bộ thẻ từ vựng theo chủ đề. Đăng nhập để luyện tập và lưu tiến độ
              ghi nhớ riêng cho tài khoản của bạn.
            </p>
          </div>
          <Link
            to={loginUrl}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <Play className="size-4" />
            Đăng nhập để luyện tập
          </Link>
        </div>

        {/* Category filter */}
        <div className="flex items-center justify-end">
          <div className="flex items-center gap-1.5 rounded-xl bg-muted/60 p-1">
            {["ALL", "TOEIC", "IELTS", "GENERAL"].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-3 py-1 text-xs font-extrabold transition-all ${
                  categoryFilter === cat
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat === "ALL" ? "Tất cả" : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Thư viện bộ thẻ (chỉ xem trước) */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-52 animate-pulse rounded-3xl border border-border bg-muted/50" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPresetSets.map((set) => (
              <div
                key={set.id}
                className="flex flex-col justify-between rounded-3xl border border-border bg-card p-6 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                      {set.level ?? "Căn bản"}
                    </span>
                    <span className="text-xs font-semibold text-muted-foreground">
                      {set.category}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-black text-foreground">{set.title}</h3>
                  <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2">
                    {set.description || "Bộ từ vựng trọng tâm được biên soạn kỹ lưỡng."}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/60 pt-4">
                  <span className="text-xs font-bold text-muted-foreground">
                    {set.cardCount} thẻ
                  </span>
                  <Link
                    to={loginUrl}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                  >
                    <Play className="size-3.5" />
                    Học ngay
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {filteredPresetSets.length === 0 && !loading ? (
          <div className="rounded-2xl border border-dashed border-border bg-card py-16 text-center">
            <Library className="mx-auto size-10 text-muted-foreground" />
            <h3 className="mt-4 text-base font-bold text-foreground">
              Chưa có bộ thẻ nào cho chủ đề này
            </h3>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner & Stats Overview */}
      <div className="flex flex-col gap-5 rounded-3xl border border-border bg-gradient-to-r from-primary/10 via-card to-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-primary">
            <Sparkles className="size-3.5" />
            Học & Ôn từ vựng thông minh
          </span>
          <h2 className="mt-2 text-2xl font-black text-foreground sm:text-3xl">Trung tâm Flashcard</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Luyện tập 600 từ TOEIC trọng tâm, tạo bộ thẻ cá nhân và theo dõi tiến độ ghi nhớ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            onClick={() => setAddCardModalOpen(true)}
            className="gap-2 rounded-xl font-bold shadow-sm"
          >
            <PlusCircle className="size-4" />
            Thêm từ mới
          </Button>
          <Button
            variant="outline"
            onClick={() => setCreateSetModalOpen(true)}
            className="gap-2 rounded-xl font-bold"
          >
            <FolderPlus className="size-4" />
            Tạo bộ thẻ
          </Button>
        </div>
      </div>

      {/* Metric Counters Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricCard
          icon={Layers3}
          label="Đã bắt đầu học"
          value={`${session?.summary.learnedCount ?? 0} từ`}
          sub="Tổng số từ trong lộ trình"
        />
        <MetricCard
          icon={Sparkles}
          label="Cần ôn hôm nay"
          value={String(session?.summary.dueCount ?? 0)}
          sub="Đến hạn ôn ngắt quãng"
        />
        <MetricCard
          icon={Flame}
          label="Chuỗi hoạt động"
          value={`${session?.summary.activeDays ?? 0}/7 ngày`}
          sub="Trong tuần qua"
        />
        <MetricCard
          icon={UserCheck}
          label="Bộ thẻ cá nhân"
          value={`${personalSets.length} bộ`}
          sub="Sổ từ & note từ bài nghe"
        />
      </div>

      {/* Main Tab Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("PRESET")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition-all ${
              activeTab === "PRESET"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <Library className="size-4" />
            Thư viện bộ thẻ ({presetSets.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("PERSONAL")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition-all ${
              activeTab === "PERSONAL"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <BookOpen className="size-4" />
            Bộ thẻ cá nhân ({personalSets.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("DAILY")}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition-all ${
              activeTab === "DAILY"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            <RotateCcw className="size-4" />
            Ôn tập hôm nay ({session?.summary.dueCount ?? 0})
          </button>
        </div>

        {activeTab === "PRESET" && (
          <div className="flex items-center gap-1.5 rounded-xl bg-muted/60 p-1">
            {["ALL", "TOEIC", "IELTS", "GENERAL"].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-3 py-1 text-xs font-extrabold transition-all ${
                  categoryFilter === cat
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat === "ALL" ? "Tất cả" : cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab 1: PRESET SETS */}
      {activeTab === "PRESET" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPresetSets.map((set) => {
            const pct = set.cardCount ? Math.round((set.learnedCount / set.cardCount) * 100) : 0;
            return (
              <div
                key={set.id}
                className="group flex flex-col justify-between rounded-3xl border border-border bg-card p-6 shadow-sm transition-all hover:border-primary/40 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                      {set.level ?? "Căn bản"}
                    </span>
                    <span className="text-xs font-semibold text-muted-foreground">{set.category}</span>
                  </div>

                  <h3 className="mt-3 text-lg font-black text-foreground group-hover:text-primary transition-colors">
                    {set.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2">
                    {set.description || "Bộ từ vựng trọng tâm được biên soạn kỹ lưỡng."}
                  </p>

                  <div className="mt-5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-muted-foreground">{set.cardCount} thẻ vựng</span>
                      <span className="text-foreground">{set.learnedCount}/{set.cardCount} đã học</span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-2 pt-2 border-t border-border/60">
                  <Button
                    onClick={() => handleOpenStudy(set)}
                    className="flex-1 gap-2 rounded-xl font-bold"
                  >
                    <Play className="size-3.5 fill-current" />
                    Học bộ này
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleOpenDetail(set)}
                    className="rounded-xl font-bold"
                  >
                    Danh sách từ
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 2: PERSONAL SETS */}
      {activeTab === "PERSONAL" && (
        <div>
          {personalSets.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center">
              <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <BookOpen className="size-7" />
              </span>
              <h3 className="mt-4 text-lg font-black text-foreground">Bạn chưa có bộ thẻ cá nhân nào</h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
                Hãy tạo bộ thẻ cá nhân đầu tiên hoặc note từ mới khi nghe chép chính tả để lưu vào sổ từ vựng của bạn.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Button onClick={() => setCreateSetModalOpen(true)} className="gap-2 rounded-xl font-bold">
                  <FolderPlus className="size-4" />
                  Tạo bộ thẻ cá nhân
                </Button>
                <Button variant="outline" onClick={() => setAddCardModalOpen(true)} className="gap-2 rounded-xl font-bold">
                  <PlusCircle className="size-4" />
                  Thêm từ mới ngay
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {personalSets.map((set) => (
                <div
                  key={set.id}
                  className="flex flex-col justify-between rounded-3xl border border-border bg-card p-6 shadow-sm hover:border-primary/40 transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                        Sổ cá nhân
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSet(set.id)}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-rose-50 hover:text-rose-600 transition-colors"
                        title="Xóa bộ thẻ này"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>

                    <h3 className="mt-3 text-lg font-black text-foreground">{set.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {set.description || "Ghi chú từ vựng cá nhân."}
                    </p>

                    <div className="mt-4 flex items-center justify-between text-xs font-bold">
                      <span className="text-muted-foreground">{set.cardCount} từ vựng</span>
                      <span className="text-primary">{set.learnedCount} đã học</span>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center gap-2 pt-2 border-t border-border/60">
                    <Button
                      onClick={() => handleOpenStudy(set)}
                      disabled={set.cardCount === 0}
                      className="flex-1 gap-2 rounded-xl font-bold"
                    >
                      <Play className="size-3.5 fill-current" />
                      Luyện tập
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => handleOpenDetail(set)}
                      className="rounded-xl font-bold"
                    >
                      Xem từ
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: DAILY SPACED REPETITION (SRS) */}
      {activeTab === "DAILY" && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          {loading ? (
            <section className="h-96 animate-pulse rounded-3xl border border-border bg-card" />
          ) : !card ? (
            /* Finished Daily Review Screen - with actions, never a dead-end! */
            <section className="rounded-3xl border border-border bg-card px-6 py-14 text-center shadow-sm">
              <span className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600 shadow-inner">
                <Check className="size-8" />
              </span>
              <h2 className="mt-5 text-2xl font-black text-foreground">Bạn đã hoàn thành phiên ôn hôm nay!</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                Các từ vựng đã được lên lịch ôn tập ngắt quãng thông minh. Nếu bạn vẫn muốn tiếp tục học thêm:
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Button
                  onClick={() => void loadData(true)}
                  className="gap-2 rounded-xl font-bold"
                >
                  <RotateCcw className="size-4" />
                  Ôn tập củng cố lại (Cram mode)
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setActiveTab("PRESET")}
                  className="gap-2 rounded-xl font-bold"
                >
                  <Library className="size-4" />
                  Học bộ thẻ khác
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => void loadData(false)}
                  className="gap-2 font-bold"
                >
                  Tải lại phiên ôn
                </Button>
              </div>
            </section>
          ) : (
            /* Active SRS Card */
            <section className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-primary">
                    {card.setTitle || "Ôn từ vựng"}
                  </span>
                  <h3 className="mt-1 text-xl font-black text-foreground">Phiên ôn Spaced Repetition</h3>
                </div>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-black text-muted-foreground">
                  {index + 1} / {session?.cards.length}
                </span>
              </div>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="mt-8 rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-card px-6 py-12 text-center sm:px-12">
                {!revealed ? (
                  <>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Gõ từ tiếng Anh tương ứng với nghĩa:
                    </p>
                    <p className="mt-5 text-3xl font-black text-foreground sm:text-4xl">{card.definition}</p>
                    <Input
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && setRevealed(true)}
                      placeholder="Nhập từ tiếng Anh..."
                      className="mx-auto mt-8 max-w-md text-center text-lg font-bold"
                      autoFocus
                    />
                    <Button className="mt-5 gap-2 rounded-xl font-bold" onClick={() => setRevealed(true)}>
                      Kiểm tra đáp án
                      <ChevronRight className="size-4" />
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Đáp án</p>
                    <div className="mt-4 flex items-center justify-center gap-3">
                      <p className="text-4xl font-black text-foreground">{card.term}</p>
                      <button
                        type="button"
                        onClick={() => speak()}
                        className="rounded-full bg-primary/10 p-2.5 text-primary hover:bg-primary/20"
                        title="Nghe phát âm"
                      >
                        <Volume2 className="size-5" />
                      </button>
                    </div>

                    {card.pronunciation && (
                      <p className="mt-2 font-mono text-sm text-muted-foreground">{card.pronunciation}</p>
                    )}

                    {answer && (
                      <p className={`mt-4 text-sm font-bold ${isCorrect ? "text-emerald-600" : "text-rose-600"}`}>
                        {isCorrect ? "Chính xác!" : `Bạn trả lời: ${answer}`}
                      </p>
                    )}

                    {card.exampleSentence && (
                      <div className="mx-auto mt-6 max-w-xl rounded-2xl bg-card/90 p-5 text-left shadow-sm">
                        <p className="font-semibold text-foreground">“{card.exampleSentence}”</p>
                        {card.exampleTranslation && (
                          <p className="mt-1 text-xs text-muted-foreground">{card.exampleTranslation}</p>
                        )}
                      </div>
                    )}

                    <p className="mt-8 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Bạn nhớ từ này ở mức nào?
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {RATINGS.map((item) => (
                        <button
                          key={item.value}
                          type="button"
                          disabled={saving}
                          onClick={() => void rate(item.value)}
                          className={`rounded-2xl border px-3 py-3 text-sm font-black transition-all disabled:opacity-50 ${item.className}`}
                        >
                          <span className="block">{item.label}</span>
                          <span className="mt-0.5 block text-[11px] font-medium opacity-80">{item.hint}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </section>
          )}

          {/* Sidebar */}
          <aside className="space-y-4">
            <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
              <p className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                Gợi ý bộ thẻ trọng tâm
              </p>
              <div className="mt-4 space-y-3">
                {presetSets.slice(0, 4).map((s) => (
                  <div
                    key={s.id}
                    onClick={() => handleOpenStudy(s)}
                    className="cursor-pointer rounded-2xl border border-border/60 p-3 hover:border-primary/40 hover:bg-muted/30 transition-all"
                  >
                    <p className="text-sm font-bold text-foreground line-clamp-1">{s.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {s.cardCount} thẻ · {s.level ?? "Căn bản"}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      )}

      {/* Modals */}
      <DeckStudyModal
        isOpen={studyModalOpen}
        onClose={() => setStudyModalOpen(false)}
        set={activeStudySet}
        cards={studyCards}
      />

      <DeckDetailModal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        set={detailSet}
        cards={detailCards}
        onStartStudy={handleOpenStudy}
        onDeleteCard={handleDeleteCard}
      />

      <CreateSetModal
        isOpen={createSetModalOpen}
        onClose={() => setCreateSetModalOpen(false)}
        onSubmit={handleCreateSet}
      />

      <AddCardModal
        isOpen={addCardModalOpen}
        onClose={() => setAddCardModalOpen(false)}
        onSubmit={handleAddCard}
        personalSets={personalSets}
      />
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Sparkles;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="flex flex-col justify-between rounded-3xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-muted-foreground">{label}</span>
        <span className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="size-4" />
        </span>
      </div>
      <div className="mt-3">
        <p className="text-2xl font-black text-foreground">{value}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>
      </div>
    </div>
  );
}
