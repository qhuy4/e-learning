import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../ui/alert-dialog";
import { BlogButton as Button } from "./studio-controls";
import { blogError, type BlogApi } from "./model";

export function BlogDeleteDialog({
  api,
  id,
  title,
  draft,
  disabled,
  onDeleted,
}: {
  api: BlogApi;
  id: string;
  title: string;
  draft: boolean;
  disabled?: boolean;
  onDeleted?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const cache = useQueryClient();
  const label = draft ? "Xóa bản nháp" : "Xóa bài viết";
  const mutation = useMutation({
    mutationFn: () => api.action(id, draft ? "deleteDraft" : "delete"),
    onSuccess: () => {
      setOpen(false);
      void cache.invalidateQueries({ queryKey: ["blog", "studio"] });
      void cache.invalidateQueries({ queryKey: ["blog", "stats"] });
      onDeleted?.();
    },
  });

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (mutation.isPending) return;
        if (next) mutation.reset();
        setOpen(next);
      }}
    >
      <AlertDialogTrigger
        render={
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={disabled}
          />
        }
      >
        <Trash2 className="size-4" aria-hidden />
        {label}
      </AlertDialogTrigger>
      <AlertDialogPopup className="blog-studio-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>{label}?</AlertDialogTitle>
          <AlertDialogDescription className="break-words">
            {draft ? (
              <>
                Bản nháp “{title}” sẽ bị xóa vĩnh viễn và không thể khôi phục.
              </>
            ) : (
              <>Bài viết “{title}” sẽ được gỡ khỏi danh sách công khai.</>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {mutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {blogError(mutation.error)}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogClose
            render={
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
              />
            }
          >
            Hủy
          </AlertDialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending
              ? "Đang xóa…"
              : draft
                ? "Xóa vĩnh viễn"
                : "Xác nhận xóa"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
