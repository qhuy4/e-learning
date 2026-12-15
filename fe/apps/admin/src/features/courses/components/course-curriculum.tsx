import { useId, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  Eye,
  EyeOff,
  FileText,
  HelpCircle,
  Play,
} from "lucide-react";
import { Badge } from "@fe/components/ui/badge";
import { Button } from "@fe/components/ui/button";
import {
  useToggleLessonPreview,
  useToggleLessonStatus,
} from "../hooks/use-admin-course";
import type {
  AdminCourseLesson,
  AdminCourseSection,
} from "../types/admin-course";

const lessonTypes = {
  video: { label: "Video", Icon: Play },
  document: { label: "Tài liệu", Icon: FileText },
  quiz: { label: "Quiz", Icon: HelpCircle },
};

function LessonVideo({ url, title }: { url: string; title: string }) {
  const id = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/,
  )?.[1];
  return id ? (
    <iframe
      src={"https://www.youtube.com/embed/" + id}
      title={title}
      className="aspect-video w-full max-w-2xl rounded-lg"
      allowFullScreen
    />
  ) : (
    <video
      src={url}
      controls
      preload="metadata"
      className="max-h-96 w-full max-w-2xl rounded-lg bg-black"
    />
  );
}

function LessonRow({
  lesson,
  courseId,
  index,
}: {
  lesson: AdminCourseLesson;
  courseId: string;
  index: number;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const togglePreview = useToggleLessonPreview(courseId);
  const toggleStatus = useToggleLessonStatus(courseId);
  const { label, Icon } = lessonTypes[
    lesson.type as keyof typeof lessonTypes
  ] ?? { label: "Bài học", Icon: FileText };
  const length = Math.floor(lesson.duration ?? 0);
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(!open)}
        className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 text-left hover:bg-muted/35"
      >
        <span className="flex min-w-0 flex-1 items-center gap-2.5 text-sm">
          <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="break-words font-medium">
            {index + 1}. {lesson.title}
          </span>
        </span>
        <span className="ml-auto flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {lesson.isPreview && <Badge variant="outline">Xem thử</Badge>}
          {!lesson.isActive && <Badge variant="secondary">Đang ẩn</Badge>}
          <span>{label}</span>
          {length > 0 && (
            <span className="tabular-nums">
              {Math.floor(length / 60)}:{String(length % 60).padStart(2, "0")}
            </span>
          )}
          <ChevronDown
            className={open ? "size-4 rotate-180" : "size-4"}
            aria-hidden
          />
        </span>
      </button>
      {open && (
        <div id={panelId} className="space-y-3 border-t bg-muted/25 p-4">
          {lesson.videoUrl && (
            <LessonVideo url={lesson.videoUrl} title={lesson.title} />
          )}
          {lesson.content && (
            <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
              {lesson.content}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={togglePreview.isPending}
              onClick={() =>
                togglePreview.mutate({
                  lessonId: lesson.id,
                  isPreview: !lesson.isPreview,
                })
              }
            >
              <Eye className="size-4" />{" "}
              {lesson.isPreview ? "Tắt xem thử" : "Bật xem thử"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={toggleStatus.isPending}
              onClick={() =>
                toggleStatus.mutate({
                  lessonId: lesson.id,
                  status: lesson.isActive ? 0 : 1,
                })
              }
            >
              {lesson.isActive ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
              {lesson.isActive ? "Ẩn bài học" : "Hiện bài học"}
            </Button>
          </div>
          {(togglePreview.isError || toggleStatus.isError) && (
            <p role="alert" className="text-sm text-destructive">
              Không lưu được thiết lập bài học.
            </p>
          )}
        </div>
      )}
    </li>
  );
}

export function CourseCurriculum({
  courseId,
  sections,
  totalLessons,
}: {
  courseId: string;
  sections: AdminCourseSection[];
  totalLessons: number;
}) {
  return (
    <section
      className="min-w-0 overflow-hidden rounded-xl border bg-card"
      aria-labelledby="course-curriculum-title"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-4 sm:px-5">
        <h2
          id="course-curriculum-title"
          className="flex items-center gap-2 font-semibold"
        >
          <BookOpen
            className="size-4 text-[var(--blog-action-text)]"
            aria-hidden
          />{" "}
          Nội dung khóa học
        </h2>
        <p className="text-xs text-muted-foreground">
          {sections.length} chương · {totalLessons} bài học
        </p>
      </header>
      {sections.length > 0 ? (
        <div className="space-y-2 p-3 sm:p-4">
          {sections.map((section, index) => (
            <details
              key={section.id}
              className="group overflow-hidden rounded-lg border"
            >
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 bg-muted/30 px-4 py-3 hover:bg-muted/55 [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold">
                  <ChevronDown
                    className="size-4 shrink-0 -rotate-90 text-muted-foreground transition-transform group-open:rotate-0"
                    aria-hidden
                  />
                  <span className="break-words">
                    Chương {index + 1} · {section.title}
                  </span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {section.lessons?.length ?? 0} bài
                </span>
              </summary>
              {section.lessons?.length ? (
                <ol className="divide-y border-t">
                  {section.lessons.map((lesson, i) => (
                    <LessonRow
                      key={lesson.id}
                      lesson={lesson}
                      index={i}
                      courseId={courseId}
                    />
                  ))}
                </ol>
              ) : (
                <p className="border-t px-4 py-3 text-sm text-muted-foreground">
                  Chương này chưa có bài học.
                </p>
              )}
            </details>
          ))}
        </div>
      ) : (
        <p className="p-6 text-center text-sm text-muted-foreground">
          Khóa học chưa có nội dung.
        </p>
      )}
    </section>
  );
}
