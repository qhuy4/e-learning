import { useState } from "react";
import { useNavigate } from "react-router";
import {
  Plus,
  Edit,
  Trash2,
  Layers,
  Search,
  Library,
  BookOpen,
} from "lucide-react";
import { toast } from "sonner";
import {
  useGetAdminFlashcardSets,
  useDeleteAdminFlashcardSet,
} from "../hooks/use-admin-flashcards";
import {
  FLASHCARD_ADMIN_CATEGORY_OPTIONS,
  FLASHCARD_CATEGORY_LABELS,
  getErrorMessage,
  unwrapArray,
  type FlashcardSet,
} from "../types/flashcard.types";
import { Button } from "@fe/components/ui/button";
import { Badge } from "@fe/components/ui/badge";
import { Input } from "@fe/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@fe/components/ui/select";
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
import FlashcardSetFormDialog from "../components/flashcard-set-form-dialog";

export default function AdminFlashcardsPage() {
  const navigate = useNavigate();
  const { data: setsResponse, isLoading, isError, refetch } = useGetAdminFlashcardSets();
  const { mutateAsync: deleteSet } = useDeleteAdminFlashcardSet();

  const [keyword, setKeyword] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [confirmDeleteSet, setConfirmDeleteSet] = useState<FlashcardSet | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editSet, setEditSet] = useState<FlashcardSet | null>(null);

  const list = unwrapArray<FlashcardSet>(setsResponse);

  const filtered = list.filter((item) => {
    const matchKeyword =
      !keyword ||
      item.title?.toLowerCase().includes(keyword.toLowerCase()) ||
      item.code?.toLowerCase().includes(keyword.toLowerCase()) ||
      item.description?.toLowerCase().includes(keyword.toLowerCase());
    const matchCategory =
      categoryFilter === "ALL" || (item.category ?? "GENERAL") === categoryFilter;
    return matchKeyword && matchCategory;
  });

  const totalCards = list.reduce((acc, cur) => acc + (cur.cardCount || 0), 0);
  const publishedSetCount = list.filter((x) => x.isPublished).length;

  const openCreateForm = () => {
    setEditSet(null);
    setFormOpen(true);
  };

  const openEditForm = (set: FlashcardSet) => {
    setEditSet(set);
    setFormOpen(true);
  };

  const handleDelete = async () => {
    if (!confirmDeleteSet) return;
    const tid = toast.loading("Đang xóa bộ thẻ...");
    try {
      await deleteSet(confirmDeleteSet.id);
      toast.success("Đã xóa bộ thẻ thành công!", { id: tid });
    } catch (err) {
      toast.error(getErrorMessage(err, "Lỗi khi xóa bộ thẻ"), { id: tid });
    } finally {
      setConfirmDeleteSet(null);
    }
  };

  if (isError) {
    return (
      <div role="alert" className="space-y-3 p-6">
        <p>Không tải được danh sách bộ thẻ.</p>
        <Button variant="outline" onClick={() => refetch()}>Thử lại</Button>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-6 p-8 pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Layers className="h-8 w-8 text-primary" />
            Quản lý Flashcard (Admin)
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Quản trị các bộ thẻ từ vựng hệ thống
          </p>
        </div>
        <Button onClick={openCreateForm} className="gap-2 shrink-0">
          <Plus className="h-4 w-4" />
          Tạo bộ thẻ mới
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-xl text-primary">
              <Library className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Tổng bộ thẻ hệ thống</p>
              <h3 className="text-2xl font-bold">{list.length}</h3>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-600">
              <BookOpen className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Tổng số thẻ luyện tập</p>
              <h3 className="text-2xl font-bold">{totalCards}</h3>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-amber-500/10 rounded-xl text-amber-600">
              <Layers className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Bộ thẻ đang xuất bản</p>
              <h3 className="text-2xl font-bold">{publishedSetCount}</h3>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Tìm kiếm theo mã, tiêu đề hoặc mô tả..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={categoryFilter}
          onValueChange={(value) => setCategoryFilter(String(value ?? "ALL"))}
        >
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Lọc chủ đề" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tất cả chủ đề</SelectItem>
            {FLASHCARD_ADMIN_CATEGORY_OPTIONS.map((value) => (
              <SelectItem key={value} value={value}>
                {FLASHCARD_CATEGORY_LABELS[value] ?? value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Data Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-16 text-center text-muted-foreground">
              Đang tải danh sách bộ thẻ...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center">
              <Layers className="mx-auto h-12 w-12 text-muted-foreground/40 mb-3" />
              <h3 className="text-lg font-semibold">Chưa có bộ thẻ nào</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
                {keyword || categoryFilter !== "ALL"
                  ? "Không tìm thấy bộ thẻ phù hợp với bộ lọc."
                  : "Bắt đầu tạo bộ thẻ flashcard đầu tiên để học viên luyện tập."}
              </p>
              <Button onClick={openCreateForm} className="mt-4 gap-2">
                <Plus className="h-4 w-4" />
                Tạo bộ thẻ ngay
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">#</TableHead>
                  <TableHead>Bộ thẻ</TableHead>
                  <TableHead className="w-[120px]">Trình độ</TableHead>
                  <TableHead className="w-[140px]">Chủ đề</TableHead>
                  <TableHead className="w-[100px] text-center">Số thẻ</TableHead>
                  <TableHead className="w-[120px] text-center">Trạng thái</TableHead>
                  <TableHead className="w-[170px] text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item, idx) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium text-muted-foreground">
                      {idx + 1}
                    </TableCell>
                    <TableCell>
                      <button
                        className="text-left"
                        onClick={() => navigate(`/flashcards/${item.id}`)}
                      >
                        <div className="font-semibold text-foreground hover:text-primary">
                          {item.title}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          <code className="rounded bg-muted px-1 py-0.5">{item.code}</code>
                          {item.description && (
                            <span className="line-clamp-1 mt-0.5">{item.description}</span>
                          )}
                        </div>
                      </button>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-normal">
                        {item.level || "Tất cả"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-normal">
                        {FLASHCARD_CATEGORY_LABELS[item.category ?? "GENERAL"] ??
                          item.category}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center font-medium">
                      {item.cardCount} thẻ
                    </TableCell>
                    <TableCell className="text-center">
                      {item.isPublished ? (
                        <Badge className="bg-emerald-100 text-emerald-800 font-normal border-0 dark:bg-emerald-900/30 dark:text-emerald-300">
                          Đã xuất bản
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="font-normal text-muted-foreground">
                          Ẩn
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground"
                          onClick={() => navigate(`/flashcards/${item.id}`)}
                          title="Quản lý thẻ trong bộ"
                        >
                          <BookOpen className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground"
                          onClick={() => openEditForm(item)}
                          title="Chỉnh sửa bộ thẻ"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => setConfirmDeleteSet(item)}
                          title="Xóa bộ thẻ"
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

      {/* Tạo / cập nhật bộ thẻ (chỉ render khi mở để mỗi lần mở là form mới) */}
      {formOpen ? (
        <FlashcardSetFormDialog onOpenChange={setFormOpen} editSet={editSet} />
      ) : null}

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={confirmDeleteSet !== null}
        title="Xác nhận xóa bộ thẻ?"
        description={`Toàn bộ thẻ trong bộ "${confirmDeleteSet?.title}" cùng trạng thái ôn tập của học viên sẽ bị xóa theo. Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa bộ thẻ"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDeleteSet(null)}
      />
    </div>
  );
}
