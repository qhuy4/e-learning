import {
  Bell,
  ChevronRight,
  CircleCheck,
  MessageSquareText,
  PencilLine,
} from "lucide-react";
import { Link } from "react-router";
import { blogDate, type InboxNote } from "./model";

export function BlogInbox({
  notes,
  onRead,
}: {
  notes: InboxNote[];
  onRead: (id: string) => void;
}) {
  const unread = notes.filter((note) => !note.isRead).length;

  return (
    <section
      className="overflow-hidden rounded-2xl border bg-card"
      aria-labelledby="blog-inbox-heading"
    >
      <header className="flex items-center gap-3 border-b p-4 sm:px-5">
        <span className="blog-studio-icon grid size-10 shrink-0 place-items-center rounded-xl">
          <Bell className="size-5" aria-hidden />
        </span>
        <div>
          <h2 id="blog-inbox-heading" className="text-base font-bold">
            Thông báo bài viết
          </h2>
          <p
            className="mt-0.5 text-sm text-muted-foreground"
            aria-live="polite"
          >
            {unread
              ? `${unread} thông báo chưa đọc`
              : "Bạn đã đọc tất cả thông báo."}
          </p>
        </div>
      </header>
      <ul className="divide-y">
        {notes.map((note) => {
          const approved = note.type === "blog.approved";
          const edited = note.type === "blog.edited";
          const Icon = edited
            ? PencilLine
            : approved
              ? CircleCheck
              : MessageSquareText;
          return (
            <li key={note.id}>
              <Link
                to={note.actionUrl}
                data-unread={!note.isRead || undefined}
                onClick={() => {
                  if (!note.isRead) onRead(note.id);
                }}
                className="blog-inbox-item group flex min-w-0 items-start gap-3 p-4 transition-colors hover:bg-muted/45 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blog-focus)] sm:items-center sm:gap-4 sm:px-5"
              >
                <span
                  className={
                    edited
                      ? "blog-studio-icon grid size-9 shrink-0 place-items-center rounded-xl"
                      : approved
                        ? "grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                        : "grid size-9 shrink-0 place-items-center rounded-xl bg-amber-500/12 text-amber-800 dark:text-amber-300"
                  }
                >
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <span>{note.title}</span>
                    {!note.isRead && (
                      <span
                        className="blog-studio-unread-dot size-1.5 shrink-0 rounded-full"
                        role="img"
                        aria-label="Chưa đọc"
                      />
                    )}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                    {note.body}
                  </p>
                  <time
                    dateTime={note.createdAt}
                    className="mt-1.5 block text-xs text-muted-foreground sm:hidden"
                  >
                    {blogDate(note.createdAt)}
                  </time>
                </div>
                <time
                  dateTime={note.createdAt}
                  className="hidden shrink-0 text-xs text-muted-foreground sm:block"
                >
                  {blogDate(note.createdAt)}
                </time>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
