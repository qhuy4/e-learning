import { useState } from "react";
import { History } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { blogDateTime, type AdminEdit } from "./model";
import { BlogButton } from "./studio-controls";

const fieldLabels: Record<string, string> = {
  title: "Tiêu đề",
  excerpt: "Mô tả ngắn",
  coverUrl: "Ảnh bìa",
  seo: "Thông tin SEO",
  content: "Nội dung",
  category: "Danh mục",
  tags: "Thẻ",
  courses: "Khóa học liên quan",
};

export function AdminEditHistory({ edits }: { edits: AdminEdit[] }) {
  if (!edits.length) return null;

  return (
    <section
      className="grid min-w-0 gap-3 rounded-xl border bg-card p-4"
      aria-labelledby="blog-admin-history"
    >
      <h2
        id="blog-admin-history"
        className="flex items-center gap-2 text-sm font-semibold"
      >
        <History
          aria-hidden
          className="size-4 shrink-0 text-[var(--blog-action-text)]"
        />
        Lịch sử Admin chỉnh sửa
      </h2>
      <ol className="grid max-h-96 gap-3 overflow-y-auto pr-1 [scrollbar-width:thin]">
        {edits.map((edit) => (
          <li
            key={edit.id}
            className="grid gap-1.5 rounded-lg border bg-muted/25 p-3 text-sm [overflow-wrap:anywhere]"
          >
            <p className="font-semibold">{edit.editorName}</p>
            <time
              dateTime={edit.editedAt}
              className="text-xs text-muted-foreground"
            >
              {blogDateTime(edit.editedAt)} · Bản {edit.revision}
            </time>
            <p className="whitespace-pre-wrap">{edit.reason}</p>
            <ul
              aria-label="Các mục đã chỉnh sửa"
              className="flex flex-wrap gap-1"
            >
              {edit.changedFields.map((field) => (
                <li
                  key={field}
                  className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
                >
                  {fieldLabels[field] ?? field}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function AdminEditReasonDialog({
  author,
  saving,
  error,
  onClose,
  onSave,
}: {
  author: string;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent
        className="blog-studio-dialog p-5 sm:max-w-md"
        showCloseButton={false}
      >
        <DialogHeader>
          <DialogTitle>Lưu chỉnh sửa bài viết</DialogTitle>
          <DialogDescription>
            Lý do sẽ được lưu trong lịch sử và gửi thông báo cho {author}.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (reason.trim() && !saving) onSave(reason.trim());
          }}
        >
          <label className="grid gap-1.5 text-sm font-medium">
            Lý do chỉnh sửa
            <textarea
              autoFocus
              required
              value={reason}
              disabled={saving}
              maxLength={1000}
              onChange={(event) => setReason(event.target.value)}
              className="min-h-24 resize-y rounded-lg border bg-background p-3 text-sm font-normal"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <BlogButton
              type="button"
              variant="outline"
              disabled={saving}
              onClick={onClose}
            >
              Hủy
            </BlogButton>
            <BlogButton type="submit" disabled={saving || !reason.trim()}>
              {saving ? "Đang lưu…" : "Lưu và gửi thông báo"}
            </BlogButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
