import { NavLink, Outlet } from "react-router";
import { AudioLines, BookOpenCheck, Layers3 } from "lucide-react";

interface PracticeMode {
  to: string;
  title: string;
  description: string;
  icon: typeof BookOpenCheck;
}

const PRACTICE_MODES: PracticeMode[] = [
  {
    to: "/practice/exams",
    title: "Đề thi",
    description: "Làm đề TOEIC, IELTS và đề tổng hợp",
    icon: BookOpenCheck,
  },
  {
    to: "/practice/dictation",
    title: "Nghe chép chính tả",
    description: "Luyện nghe từng câu và tự đối chiếu đáp án",
    icon: AudioLines,
  },
  {
    to: "/practice/flashcards",
    title: "Flashcard",
    description: "Ôn từ vựng theo lộ trình ghi nhớ",
    icon: Layers3,
  },
];

/** Vỏ giao diện chung của khu Luyện tập — nội dung từng tab nằm ở route con. */
export function PracticePage() {
  return (
    <div className="min-h-screen bg-muted/40 py-8">
      <div className="mx-auto max-w-6xl space-y-6 px-4 lg:px-6">
        <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div>
            <p className="text-sm font-bold text-primary">HỌC MỖI NGÀY</p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-foreground">Luyện tập</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Chọn hình thức phù hợp để luyện nghe, từ vựng và kỹ năng làm bài.
            </p>
          </div>
          <div className="mt-6 grid gap-3 md:grid-cols-3">
            {PRACTICE_MODES.map((mode) => {
              const Icon = mode.icon;
              return (
                <NavLink
                  key={mode.to}
                  to={mode.to}
                  className={({ isActive }) =>
                    `flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                      isActive
                        ? "border-primary bg-primary/10 shadow-sm"
                        : "border-border bg-card hover:border-primary/40 hover:bg-muted/50"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                          isActive
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <Icon className="size-5" />
                      </span>
                      <span>
                        <span className="block font-extrabold text-foreground">{mode.title}</span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">
                          {mode.description}
                        </span>
                      </span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </section>

        <Outlet />
      </div>
    </div>
  );
}
