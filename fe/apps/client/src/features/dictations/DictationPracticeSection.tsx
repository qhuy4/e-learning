import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  ArrowLeft,
  AudioLines,
  Briefcase,
  GraduationCap,
  Layers3,
  MessageCircle,
  Search,
  SearchX,
} from "lucide-react";
import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { dictationService } from "./services/dictation.service";
import { DictationCard } from "./components/DictationCard";
import { DictationPlayer } from "./components/DictationPlayer";
import type { DictationSummary } from "./types";
import {
  CATEGORY_DESCRIPTIONS,
  LEVEL_ORDER,
  categoryLabel,
  levelLabel,
} from "./utils";

const CATEGORY_ORDER = ["SHORT_CONVERSATIONS", "TOEIC", "IELTS"];

const CATEGORY_ICONS: Record<string, typeof MessageCircle> = {
  SHORT_CONVERSATIONS: MessageCircle,
  TOEIC: Briefcase,
  IELTS: GraduationCap,
};

type HubView = "TOPICS" | "TOPIC_LESSONS" | "PRACTICE";

function levelRank(level: string): number {
  const i = LEVEL_ORDER.indexOf(level);
  return i === -1 ? LEVEL_ORDER.length : i;
}

export function DictationPracticeSection({
  onSwitchToFlashcards,
}: {
  onSwitchToFlashcards?: () => void;
}) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [items, setItems] = useState<DictationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [view, setView] = useState<HubView>("TOPICS");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    dictationService
      .list()
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch(() => {
        if (!cancelled) setError("Không tải được danh sách bài nghe. Vui lòng thử lại.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const topics = useMemo(() => {
    const counts = new Map<string, DictationSummary[]>();
    for (const item of items) {
      const arr = counts.get(item.category) ?? [];
      arr.push(item);
      counts.set(item.category, arr);
    }
    const keys = Array.from(counts.keys()).sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a);
      const ib = CATEGORY_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    return keys.map((key) => {
      const lessons = counts.get(key) ?? [];
      const ranks = lessons.map((l) => levelRank(l.level));
      const minLevel = lessons[ranks.indexOf(Math.min(...ranks))]?.level ?? "BEGINNER";
      const maxLevel = lessons[ranks.indexOf(Math.max(...ranks))]?.level ?? "BEGINNER";
      return {
        key,
        label: categoryLabel(key),
        description:
          CATEGORY_DESCRIPTIONS[key] ?? "Các bài nghe chép chính tả bổ sung do giảng viên cập nhật.",
        lessons,
        minLevel,
        maxLevel,
      };
    });
  }, [items]);

  const topicLessons = useMemo(() => {
    const topic = topics.find((t) => t.key === activeCategory);
    if (!topic) return [];
    const k = search.trim().toLocaleLowerCase("vi");
    return topic.lessons.filter(
      (l) =>
        !k ||
        l.title.toLocaleLowerCase("vi").includes(k) ||
        (l.description ?? "").toLocaleLowerCase("vi").includes(k),
    );
  }, [topics, activeCategory, search]);

  const lessonsByLevel = useMemo(() => {
    const groups = new Map<string, DictationSummary[]>();
    for (const lesson of topicLessons) {
      const arr = groups.get(lesson.level) ?? [];
      arr.push(lesson);
      groups.set(lesson.level, arr);
    }
    return Array.from(groups.entries()).sort((a, b) => levelRank(a[0]) - levelRank(b[0]));
  }, [topicLessons]);

  const lessonListForNav = topicLessons;

  const nextLesson = useMemo(() => {
    if (activeId == null) return null;
    const pos = lessonListForNav.findIndex((x) => x.id === activeId);
    if (pos === -1 || pos === lessonListForNav.length - 1) return null;
    return lessonListForNav[pos + 1];
  }, [activeId, lessonListForNav]);

  const prevLesson = useMemo(() => {
    if (activeId == null) return null;
    const pos = lessonListForNav.findIndex((x) => x.id === activeId);
    if (pos <= 0) return null;
    return lessonListForNav[pos - 1];
  }, [activeId, lessonListForNav]);

  // "Làm tới câu nào / bài nào" là dữ liệu tiến trình theo từng tài khoản
  // → tài khoản khách phải đăng nhập trước khi vào phòng luyện nghe.
  const openPractice = (id: number) => {
    if (!isAuthenticated) {
      navigate(`/student/login?redirect=${encodeURIComponent("/practice/dictation")}`);
      return;
    }
    setActiveId(id);
    setView("PRACTICE");
  };

  if (view === "PRACTICE" && activeId != null) {
    return (
      <DictationPlayer
        key={activeId}
        dictationId={activeId}
        onExit={() => {
          setActiveId(null);
          setView("TOPIC_LESSONS");
        }}
        onNextLesson={nextLesson ? () => setActiveId(nextLesson.id) : undefined}
        nextLessonTitle={nextLesson?.title ?? null}
        onPrevLesson={prevLesson ? () => setActiveId(prevLesson.id) : undefined}
        prevLessonTitle={prevLesson?.title ?? null}
      />
    );
  }

  const openTopic = (key: string) => {
    setActiveCategory(key);
    setSearch("");
    setView("TOPIC_LESSONS");
  };

  return (
    <div className="space-y-6">
      {/* Top banner */}
      <div className="flex flex-col gap-4 rounded-3xl border border-border bg-gradient-to-r from-primary/10 via-card to-card p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-primary">
            <AudioLines className="size-3.5" />
            Luyện nghe tự do · Không chấm điểm
          </span>
          <h2 className="mt-2 text-2xl font-black text-foreground sm:text-3xl">
            Nghe chép chính tả (Dictation)
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Chọn chủ đề phù hợp với bạn: nhấn Ctrl để nghe câu (không giới hạn số lần), gõ lại những
            gì bạn nghe được. Từ sai sẽ bị gạch chân đỏ kèm gợi ý hiện từng từ hoặc hiển thị nguyên câu.
          </p>
        </div>

        {onSwitchToFlashcards && (
          <Button
            variant="outline"
            onClick={onSwitchToFlashcards}
            className="gap-2 rounded-xl font-bold shadow-sm"
          >
            <Layers3 className="size-4" />
            Vào Flashcard ôn tập từ đã lưu
          </Button>
        )}
      </div>

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-52 animate-pulse rounded-2xl border border-border bg-muted/50" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-dashed border-border bg-card py-16 text-center">
          <SearchX className="mx-auto size-10 text-muted-foreground" />
          <h3 className="mt-4 text-base font-bold text-foreground">{error}</h3>
        </div>
      ) : view === "TOPICS" ? (
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <AudioLines className="size-4 text-primary" />
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-muted-foreground">
              Chọn chủ đề luyện nghe
            </h3>
          </div>
          {topics.length === 0 ? (
            <div className="py-12 text-center">
              <SearchX className="mx-auto size-10 text-muted-foreground" />
              <h3 className="mt-4 text-base font-bold text-foreground">Chưa có bài nghe nào</h3>
              <p className="mt-1 text-sm text-muted-foreground">Giảng viên sẽ sớm cập nhật thêm bài nghe mới.</p>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {topics.map((topic) => {
                const Icon = CATEGORY_ICONS[topic.key] ?? AudioLines;
                return (
                  <button
                    key={topic.key}
                    type="button"
                    onClick={() => openTopic(topic.key)}
                    className="group flex flex-col rounded-2xl border border-border bg-card p-6 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
                  >
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="size-6" />
                    </span>
                    <h4 className="mt-4 text-lg font-black text-foreground group-hover:text-primary">
                      {topic.label}
                    </h4>
                    <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-muted-foreground">
                      {topic.description}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
                      <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-extrabold text-muted-foreground">
                        {topic.lessons.length} bài nghe
                      </span>
                      <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-extrabold text-primary">
                        Cấp độ {levelLabel(topic.minLevel).split(" · ")[0]}
                        {topic.minLevel !== topic.maxLevel
                          ? ` → ${levelLabel(topic.maxLevel).split(" · ")[0]}`
                          : ""}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 rounded-xl font-bold"
                  onClick={() => {
                    setActiveCategory(null);
                    setView("TOPICS");
                  }}
                >
                  <ArrowLeft className="size-4" />
                  Chủ đề khác
                </Button>
                <div>
                  <h3 className="text-lg font-black text-foreground">
                    {categoryLabel(activeCategory ?? "")}
                  </h3>
                  <p className="text-xs font-semibold text-muted-foreground">
                    {topicLessons.length} bài nghe · chia theo cấp độ
                  </p>
                </div>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm bài nghe trong chủ đề..."
                  className="rounded-xl pl-9 font-semibold"
                />
              </div>
            </div>
          </div>

          {lessonsByLevel.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card py-16 text-center">
              <SearchX className="mx-auto size-10 text-muted-foreground" />
              <h3 className="mt-4 text-base font-bold text-foreground">Không tìm thấy bài nghe phù hợp</h3>
              {search && (
                <Button variant="outline" size="sm" className="mt-4" onClick={() => setSearch("")}>
                  Xóa bộ lọc
                </Button>
              )}
            </div>
          ) : (
            lessonsByLevel.map(([level, lessons]) => (
              <section key={level} className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold text-primary">
                    {levelLabel(level)}
                  </span>
                  <span className="text-xs font-bold text-muted-foreground">
                    {lessons.length} bài nghe
                  </span>
                </div>
                <div className="flex flex-col gap-3">
                  {lessons.map((item) => (
                    <DictationCard
                      key={item.id}
                      dictation={item}
                      onOpen={openPractice}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </>
      )}
    </div>
  );
}
