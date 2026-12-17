import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@fe/components/ui/dialog";
import { Button } from "@fe/components/ui/button";
import { Textarea } from "@fe/components/ui/textarea";
import { Badge } from "@fe/components/ui/badge";
import { useBatchImportFlashcardCards } from "../hooks/use-admin-flashcards";
import {
  getErrorMessage,
  parseBatchImportLines,
  unwrapPayload,
} from "../types/flashcard.types";

interface FlashcardBatchImportDialogProps {
  onOpenChange: (open: boolean) => void;
  setId: number;
}

interface BatchImportResult {
  ok?: boolean;
  importedCount?: number;
  totalRequested?: number;
}

export default function FlashcardBatchImportDialog({
  onOpenChange,
  setId,
}: FlashcardBatchImportDialogProps) {
  const [raw, setRaw] = useState("");
  const { mutateAsync: batchImport } = useBatchImportFlashcardCards();

  const parsed = useMemo(() => parseBatchImportLines(raw), [raw]);
  const totalLines = raw.split("\n").filter((l) => l.trim()).length;
  const skippedLines = totalLines - parsed.length;

  const handleSubmit = async () => {
    if (!parsed.length) {
      toast.error("Không có dòng hợp lệ nào để nhập");
      return;
    }

    const tid = toast.loading("Đang nhập hàng loạt thẻ...");
    try {
      const result = unwrapPayload<BatchImportResult>(
        await batchImport({ setId, cards: parsed }),
      );
      const importedCount = result?.importedCount ?? parsed.length;
      toast.success(`Nhập thành công ${importedCount}/${parsed.length} thẻ!`, {
        id: tid,
      });
      onOpenChange(false);
    } catch (err) {
      toast.error(getErrorMessage(err), { id: tid });
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nhập thẻ hàng loạt</DialogTitle>
          <DialogDescription>
            Mỗi dòng một thẻ, các cột tách bằng dấu <code>|</code> theo thứ tự:{" "}
            <code>term | definition | pronunciation | example_sentence | example_translation</code>.
            Chỉ bắt buộc 2 cột đầu. Thẻ trùng từ vựng sẽ được cập nhật nghĩa mới.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2">
          <Textarea
            placeholder={`appointment | cuộc hẹn | /əˈpɔɪntmənt/ | I need to make an appointment. | Tôi cần đặt cuộc hẹn.\nagreement | thỏa thuận, hợp đồng`}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            rows={10}
            className="font-mono text-xs"
          />
          <div className="flex items-center gap-2 text-sm">
            <Badge variant="secondary">{parsed.length} thẻ hợp lệ</Badge>
            {skippedLines > 0 && (
              <Badge variant="outline" className="text-amber-600 border-amber-300">
                {skippedLines} dòng bị bỏ qua
              </Badge>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button onClick={handleSubmit} disabled={!parsed.length}>
            Nhập {parsed.length} thẻ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
