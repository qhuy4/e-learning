import { useState } from "react";
import { FolderPlus, X } from "lucide-react";
import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import { Textarea } from "@fe/components/ui/textarea";

interface CreateSetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { title: string; description?: string; level?: string }) => Promise<void>;
}

export function CreateSetModal({ isOpen, onClose, onSubmit }: CreateSetModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState("Cá nhân");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ title: title.trim(), description: description.trim(), level });
      setTitle("");
      setDescription("");
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm animate-in fade-in-0 duration-200">
      <div className="relative w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="size-5" />
        </button>

        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <FolderPlus className="size-6" />
          </span>
          <div>
            <h3 className="text-xl font-extrabold text-foreground">Tạo bộ thẻ mới</h3>
            <p className="text-xs text-muted-foreground">Tạo bộ flashcard theo chủ đề hoặc mục tiêu riêng của bạn</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-bold text-foreground">Tên bộ thẻ *</label>
            <Input
              required
              placeholder="Ví dụ: Từ vựng Nghe chép chính tả Unit 1, TOEIC Part 5..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5"
              autoFocus
            />
          </div>

          <div>
            <label className="text-xs font-bold text-foreground">Mô tả ngắn (tùy chọn)</label>
            <Textarea
              placeholder="Ghi chú thêm về mục đích của bộ thẻ này..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 resize-none text-sm"
              rows={3}
            />
          </div>

          <div>
            <label className="text-xs font-bold text-foreground">Trình độ / Phân loại</label>
            <Input
              placeholder="Ví dụ: Căn bản, 550+, B1, Nâng cao..."
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="mt-1.5 text-sm"
            />
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Hủy
            </Button>
            <Button type="submit" disabled={!title.trim() || submitting} className="font-bold">
              {submitting ? "Đang tạo..." : "Tạo bộ thẻ"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
