import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@fe/components/ui/dialog";
import { Button } from "@fe/components/ui/button";
import { Input } from "@fe/components/ui/input";
import { Textarea } from "@fe/components/ui/textarea";
import { Label } from "@fe/components/ui/label";
import { Checkbox } from "@fe/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@fe/components/ui/select";
import {
  useCreateAdminFlashcardSet,
  useUpdateAdminFlashcardSet,
} from "../hooks/use-admin-flashcards";
import {
  FLASHCARD_ADMIN_CATEGORY_OPTIONS,
  FLASHCARD_CATEGORY_LABELS,
  FLASHCARD_LEVEL_SUGGESTIONS,
  getErrorMessage,
  type FlashcardSet,
} from "../types/flashcard.types";

interface FlashcardSetFormDialogProps {
  onOpenChange: (open: boolean) => void;
  /** Có giá trị → chế độ sửa; để trống → chế độ tạo mới. */
  editSet?: FlashcardSet | null;
}

/**
 * Parent chỉ render dialog khi mở → mỗi lần mở là mount mới và state
 * khởi tạo trực tiếp từ `editSet` (không cần useEffect reset form).
 */
export default function FlashcardSetFormDialog({
  onOpenChange,
  editSet,
}: FlashcardSetFormDialogProps) {
  const isEdit = !!editSet;
  const { mutateAsync: createSet } = useCreateAdminFlashcardSet();
  const { mutateAsync: updateSet } = useUpdateAdminFlashcardSet();

  const [code, setCode] = useState(editSet?.code ?? "");
  const [title, setTitle] = useState(editSet?.title ?? "");
  const [description, setDescription] = useState(editSet?.description ?? "");
  const [level, setLevel] = useState(editSet?.level ?? "");
  const [category, setCategory] = useState(editSet?.category ?? "GENERAL");
  const [isPublished, setIsPublished] = useState(editSet?.isPublished ?? true);

  const handleSubmit = async () => {
    if (!title.trim() || (!isEdit && !code.trim())) {
      toast.error("Vui lòng nhập mã bộ thẻ và tiêu đề");
      return;
    }

    const tid = toast.loading(isEdit ? "Đang cập nhật bộ thẻ..." : "Đang tạo bộ thẻ...");
    try {
      if (isEdit) {
        await updateSet({
          id: editSet!.id,
          data: { title, description, level, category, isPublished },
        });
        toast.success("Cập nhật bộ thẻ thành công!", { id: tid });
      } else {
        await createSet({ code, title, description, level, category });
        toast.success("Tạo bộ thẻ thành công!", { id: tid });
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(getErrorMessage(err), { id: tid });
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Cập nhật bộ thẻ" : "Tạo bộ thẻ mới"}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="flashcard-set-code">
              Mã bộ thẻ <span className="text-destructive">*</span>
            </Label>
            <Input
              id="flashcard-set-code"
              placeholder="vd: toeic-office"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={isEdit}
              maxLength={80}
            />
            {isEdit && (
              <p className="text-xs text-muted-foreground">
                Mã bộ thẻ không thay đổi được sau khi tạo.
              </p>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="flashcard-set-title">
              Tiêu đề <span className="text-destructive">*</span>
            </Label>
            <Input
              id="flashcard-set-title"
              placeholder="vd: TOEIC: Văn phòng & Nhân sự"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="flashcard-set-description">Mô tả</Label>
            <Textarea
              id="flashcard-set-description"
              placeholder="Mô tả nội dung bộ thẻ này..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="flashcard-set-level">Trình độ</Label>
              <Input
                id="flashcard-set-level"
                placeholder="vd: 550+, B2-C1, A1-A2"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                list="flashcard-level-suggestions"
                maxLength={20}
              />
              <datalist id="flashcard-level-suggestions">
                {FLASHCARD_LEVEL_SUGGESTIONS.map((lv) => (
                  <option key={lv} value={lv} />
                ))}
              </datalist>
            </div>

            <div className="grid gap-2">
              <Label>Chủ đề</Label>
              <Select value={category} onValueChange={(value) => setCategory(value ?? "GENERAL")}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn chủ đề" />
                </SelectTrigger>
                <SelectContent>
                  {FLASHCARD_ADMIN_CATEGORY_OPTIONS.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {FLASHCARD_CATEGORY_LABELS[cat] ?? cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {isEdit && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="flashcard-set-published"
                checked={isPublished}
                onCheckedChange={(checked) => setIsPublished(!!checked)}
              />
              <Label htmlFor="flashcard-set-published" className="font-normal cursor-pointer">
                Hiển thị cho học viên (đã xuất bản)
              </Label>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button onClick={handleSubmit}>{isEdit ? "Lưu thay đổi" : "Tạo bộ thẻ"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
