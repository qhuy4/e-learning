import { useEffect, useState } from "react";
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
import {
  useAddAdminFlashcardCard,
  useUpdateAdminFlashcardCard,
} from "../hooks/use-admin-flashcards";
import type { FlashcardItem } from "../types/flashcard.types";

interface FlashcardItemFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  setId: number;
  /** Có giá trị → chế độ sửa thẻ; để trống → thêm thẻ mới. */
  editCard?: FlashcardItem | null;
}

export default function FlashcardItemFormDialog({
  open,
  onOpenChange,
  setId,
  editCard,
}: FlashcardItemFormDialogProps) {
  const isEdit = !!editCard;
  const { mutateAsync: addCard } = useAddAdminFlashcardCard();
  const { mutateAsync: updateCard } = useUpdateAdminFlashcardCard();

  const [term, setTerm] = useState("");
  const [definition, setDefinition] = useState("");
  const [pronunciation, setPronunciation] = useState("");
  const [exampleSentence, setExampleSentence] = useState("");
  const [exampleTranslation, setExampleTranslation] = useState("");

  useEffect(() => {
    if (!open) return;
    setTerm(editCard?.term ?? "");
    setDefinition(editCard?.definition ?? "");
    setPronunciation(editCard?.pronunciation ?? "");
    setExampleSentence(editCard?.exampleSentence ?? "");
    setExampleTranslation(editCard?.exampleTranslation ?? "");
  }, [open, editCard]);

  const handleSubmit = async () => {
    if (!term.trim() || !definition.trim()) {
      toast.error("Vui lòng nhập từ vựng và nghĩa/định nghĩa");
      return;
    }

    const payload = {
      term: term.trim(),
      definition: definition.trim(),
      pronunciation: pronunciation.trim(),
      exampleSentence: exampleSentence.trim(),
      exampleTranslation: exampleTranslation.trim(),
    };

    const tid = toast.loading(isEdit ? "Đang cập nhật thẻ..." : "Đang thêm thẻ...");
    try {
      if (isEdit) {
        await updateCard({ id: editCard!.id, setId, data: payload });
        toast.success("Cập nhật thẻ thành công!", { id: tid });
      } else {
        await addCard({ setId, ...payload });
        toast.success("Thêm thẻ thành công!", { id: tid });
      }
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Có lỗi xảy ra", {
        id: tid,
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Cập nhật thẻ" : "Thêm thẻ mới"}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="flashcard-card-term">
              Từ vựng <span className="text-destructive">*</span>
            </Label>
            <Input
              id="flashcard-card-term"
              placeholder="vd: appointment"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              maxLength={255}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="flashcard-card-definition">
              Nghĩa / định nghĩa <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="flashcard-card-definition"
              placeholder="vd: cuộc hẹn, sự xếp đặt"
              value={definition}
              onChange={(e) => setDefinition(e.target.value)}
              rows={2}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="flashcard-card-pronunciation">Phiên âm IPA</Label>
            <Input
              id="flashcard-card-pronunciation"
              placeholder="vd: /əˈpɔɪntmənt/"
              value={pronunciation}
              onChange={(e) => setPronunciation(e.target.value)}
              maxLength={255}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="flashcard-card-example">Câu ví dụ</Label>
            <Textarea
              id="flashcard-card-example"
              placeholder="vd: I need to make an appointment with the manager."
              value={exampleSentence}
              onChange={(e) => setExampleSentence(e.target.value)}
              rows={2}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="flashcard-card-example-translation">Dịch câu ví dụ</Label>
            <Textarea
              id="flashcard-card-example-translation"
              placeholder="vd: Tôi cần đặt một cuộc hẹn với người quản lý."
              value={exampleTranslation}
              onChange={(e) => setExampleTranslation(e.target.value)}
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button onClick={handleSubmit}>{isEdit ? "Lưu thay đổi" : "Thêm thẻ"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
