import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import {
  blogError,
  type AdminTerm,
  type BlogApi,
  type TermKind,
} from "./model";
import { BlogButton } from "./studio-controls";

export type TermAction =
  | { type: "add"; kind: TermKind }
  | { type: "edit" | "delete"; term: AdminTerm };

export function BlogTermDialog({
  action,
  api,
  onClose,
}: {
  action: TermAction;
  api: BlogApi;
  onClose: () => void;
}) {
  const cache = useQueryClient();
  const term = action.type === "add" ? undefined : action.term;
  const kind = action.type === "add" ? action.kind : action.term.kind;
  const termLabel = kind === "category" ? "danh mục" : "thẻ";
  const [name, setName] = useState(term?.name ?? "");
  const cancelRef = useRef<HTMLButtonElement>(null);
  const mutation = useMutation({
    mutationFn: () =>
      action.type === "delete"
        ? api.deleteTerm(action.term)
        : api.saveTerm(kind, name.trim(), term?.id),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["blog", "terms"] });
      onClose();
    },
  });
  const error = mutation.isError && (
    <p role="alert" className="text-sm text-[var(--blog-danger)]">
      {blogError(mutation.error)}
    </p>
  );
  const close = () => {
    if (!mutation.isPending) onClose();
  };

  if (action.type === "delete") {
    return (
      <AlertDialog open onOpenChange={close}>
        <AlertDialogPopup
          className="blog-studio-dialog"
          initialFocus={cancelRef}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa {termLabel}?</AlertDialogTitle>
            <AlertDialogDescription className="[overflow-wrap:anywhere]">
              Bạn muốn xóa “{action.term.name}”?{" "}
              {kind === "category" ? "Danh mục" : "Thẻ"} đang được bài viết sử
              dụng sẽ được giữ lại.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error}
          <AlertDialogFooter>
            <BlogButton
              ref={cancelRef}
              variant="outline"
              disabled={mutation.isPending}
              onClick={close}
            >
              Hủy
            </BlogButton>
            <BlogButton
              variant="destructive"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate()}
            >
              {mutation.isPending ? "Đang xóa…" : "Xác nhận xóa"}
            </BlogButton>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    );
  }

  return (
    <Dialog open onOpenChange={close}>
      <DialogContent className="blog-studio-dialog p-5" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>
            {action.type === "edit" ? "Chỉnh sửa" : "Thêm"} {termLabel}
          </DialogTitle>
          <DialogDescription>
            Nhập tên {termLabel} dùng khi phân loại bài viết.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim() && !mutation.isPending) mutation.mutate();
          }}
        >
          <label className="grid gap-1.5 font-medium">
            Tên {termLabel}
            <Input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              required
              disabled={mutation.isPending}
            />
          </label>
          {error}
          <div className="flex justify-end gap-2">
            <BlogButton
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={close}
            >
              Hủy
            </BlogButton>
            <BlogButton
              type="submit"
              disabled={!name.trim() || mutation.isPending}
            >
              {mutation.isPending
                ? "Đang lưu…"
                : action.type === "edit"
                  ? "Lưu thay đổi"
                  : "Thêm " + termLabel}
            </BlogButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
