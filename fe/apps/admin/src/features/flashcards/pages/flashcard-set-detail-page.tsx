import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  Plus,
  Edit,
  Trash2,
  Upload,
  Layers,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import {
  useGetAdminFlashcardSets,
  useGetAdminFlashcardCards,
  useDeleteAdminFlashcardCard,
} from "../hooks/use-admin-flashcards";
import {
  FLASHCARD_CATEGORY_LABELS,
  type FlashcardItem,
} from "../types/flashcard.types";
import { Button } from "@fe/components/ui/button";
import { Badge } from "@fe/components/ui/badge";
import { Input } from "@fe/components/ui/input";
import { Card, CardContent } from "@fe/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@fe/components/ui/table";
import { ConfirmDialog } from "../../../components/confirm-dialog";
import FlashcardItemFormDialog from "../components/flashcard-item-form-dialog";
import FlashcardBatchImportDialog from "../components/flashcard-batch-import-dialog";

export default function AdminFlashcardSetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const setId = Number(id);
  const navigate = useNavigate();

  const { data: setsResponse, isLoading: setsLoading } = useGetAdminFlashcardSets();
  const { mutateAsync: deleteCard } = useDeleteAdminFlashcardCard();

  const [keyword, setKeyword] = useState("");
  const [itemFormOpen, setItemFormOpen] = useState(false);
  const [editCard, setEditCard] = useState<FlashcardItem | null>(null);
  const [batchImportOpen, setBatchImportOpen] = useState(false);
  const [confirmDeleteCard, setConfirmDeleteCard] = useState<FlashcardItem | null>(null);

  const rawSetList = ((setsResponse as any)?.data ?? setsResponse) || [];
  const setList: any[] = Array.isArray(rawSetList) ? rawSetList : [];
  const currentSet = setList.find((s) => Number(s.id) === setId);

  // BE admin chỉ trả bộ thẻ hệ thống: chờ danh sách tải xong và chỉ fetch thẻ
  // khi bộ này thực sự tồn tại trong danh sách (tránh request 404 noisy).
  const { data: cardsResponse, isLoading } = useGetAdminFlashcardCards(
    !setsLoading && currentSet ? setId : undefined,
  );

  const rawCards = ((cardsResponse as any)?.data ?? cardsResponse) || [];
  const cards: FlashcardItem[] = Array.isArray(rawCards) ? rawCards : [];

  const filteredCards = cards.filter((card) => {
    if (!keyword) return true;
    const kw = keyword.toLowerCase();
    return (
      card.term?.toLowerCase().includes(kw) ||
      card.definition?.toLowerCase().includes(kw)
    );
  });

  const openAddCardForm = () => {
    setEditCard(null);
    setItemFormOpen(true);
  };

  const openEditCardForm = (card: FlashcardItem) => {
    setEditCard(card);
    setItemFormOpen(true);
  };

  const handleDeleteCard = async () => {
    if (!confirmDeleteCard) return;
    const tid = toast.loading("Đang xóa thẻ...");
    try {
      await deleteCard({ id: confirmDeleteCard.id, setId });
      toast.success("Đã xóa thẻ thành công!", { id: tid });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Lỗi khi xóa thẻ", {
        id: tid,
      });
    } finally {
      setConfirmDeleteCard(null);
    }
  };

  // Chờ danh sách bộ thẻ tải xong mới kết luận "không tìm thấy",
  // tránh gọi /sets/:id/cards cho bộ không thuộc phạm vi admin (gây log 404).
  if (!setsLoading && !currentSet) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-24 gap-4">
        <Layers className="h-12 w-12 text-muted-foreground/40" />
        <p className="text-muted-foreground">Không tìm thấy bộ thẻ này.</p>
        <Button variant="outline" onClick={() => navigate("/flashcards")} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Về danh sách bộ thẻ
        </Button>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-6 p-8 pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="mt-0.5 shrink-0"
            onClick={() => navigate("/flashcards")}
            title="Về danh sách bộ thẻ"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2 flex-wrap">
              <Layers className="h-7 w-7 text-primary shrink-0" />
              {currentSet?.title ?? "Đang tải..."}
            </h1>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              {currentSet?.code && (
                <Badge variant="secondary" className="font-mono text-[11px]">
                  {currentSet.code}
                </Badge>
              )}
              <Badge variant="outline" className="font-normal">
                {FLASHCARD_CATEGORY_LABELS[currentSet?.category ?? "GENERAL"] ??
                  currentSet?.category}
              </Badge>
              <Badge variant="outline" className="font-normal">
                {currentSet?.level || "Tất cả"}
              </Badge>
              {currentSet && !currentSet.isPublished && (
                <Badge variant="outline" className="font-normal text-muted-foreground">
                  Đang ẩn
                </Badge>
              )}
            </div>
            {currentSet?.description && (
              <p className="text-sm text-muted-foreground mt-2 max-w-2xl">
                {currentSet.description}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" onClick={() => setBatchImportOpen(true)} className="gap-2">
            <Upload className="h-4 w-4" />
            Nhập hàng loạt
          </Button>
          <Button onClick={openAddCardForm} className="gap-2">
            <Plus className="h-4 w-4" />
            Thêm thẻ mới
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="relative w-full sm:max-w-sm">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Tìm từ vựng hoặc nghĩa..."
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Cards Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading || setsLoading ? (
            <div className="py-16 text-center text-muted-foreground">
              Đang tải danh sách thẻ...
            </div>
          ) : filteredCards.length === 0 ? (
            <div className="py-16 text-center">
              <Layers className="mx-auto h-12 w-12 text-muted-foreground/40 mb-3" />
              <h3 className="text-lg font-semibold">
                {cards.length ? "Không tìm thấy thẻ phù hợp" : "Bộ thẻ chưa có thẻ nào"}
              </h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
                {cards.length
                  ? "Thử thay đổi từ khóa tìm kiếm."
                  : "Thêm thủ công từng thẻ hoặc dùng nút nhập hàng loạt."}
              </p>
              {!cards.length && (
                <Button onClick={openAddCardForm} className="mt-4 gap-2">
                  <Plus className="h-4 w-4" />
                  Thêm thẻ ngay
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[60px]">#</TableHead>
                  <TableHead className="w-[220px]">Từ vựng</TableHead>
                  <TableHead>Nghĩa / định nghĩa</TableHead>
                  <TableHead className="w-[160px]">Ví dụ</TableHead>
                  <TableHead className="w-[120px] text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCards.map((card) => (
                  <TableRow key={card.id}>
                    <TableCell className="font-medium text-muted-foreground">
                      {card.position}
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold text-foreground">{card.term}</div>
                      {card.pronunciation && (
                        <div className="text-xs text-muted-foreground font-mono mt-0.5">
                          {card.pronunciation}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{card.definition}</div>
                    </TableCell>
                    <TableCell>
                      {card.exampleSentence ? (
                        <div className="max-w-xs">
                          <div className="text-xs text-foreground line-clamp-2">
                            {card.exampleSentence}
                          </div>
                          {card.exampleTranslation && (
                            <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                              {card.exampleTranslation}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground"
                          onClick={() => openEditCardForm(card)}
                          title="Chỉnh sửa thẻ"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => setConfirmDeleteCard(card)}
                          title="Xóa thẻ"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Bottom actions */}
      <div className="flex justify-start">
        <Button variant="outline" onClick={() => navigate("/flashcards")} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Về danh sách bộ thẻ
        </Button>
      </div>

      {/* Thêm / cập nhật thẻ */}
      <FlashcardItemFormDialog
        open={itemFormOpen}
        onOpenChange={setItemFormOpen}
        setId={setId}
        editCard={editCard}
      />

      {/* Nhập hàng loạt */}
      <FlashcardBatchImportDialog
        open={batchImportOpen}
        onOpenChange={setBatchImportOpen}
        setId={setId}
      />

      {/* Confirm Delete Card Dialog */}
      <ConfirmDialog
        open={confirmDeleteCard !== null}
        title="Xác nhận xóa thẻ?"
        description={`Thẻ "${confirmDeleteCard?.term}" sẽ bị xóa cùng trạng thái ôn tập của học viên. Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa thẻ"
        onConfirm={handleDeleteCard}
        onCancel={() => setConfirmDeleteCard(null)}
      />
    </div>
  );
}
