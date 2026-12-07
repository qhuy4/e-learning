import { useState } from "react";
import { useNavigate } from "react-router";
import { Plus, Edit, Trash2, Headphones, Play, Search, Volume2, HelpCircle } from "lucide-react";
import { toast } from "sonner";
import { useGetAdminDictations, useDeleteAdminDictation } from "../hooks/use-admin-dictations";
import { DictationLevel, DICTATION_CATEGORY_LABELS } from "../types/dictation.types";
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

const LEVEL_CONFIG: Record<string, { label: string; color: string }> = {
  [DictationLevel.BEGINNER]: { label: "Sơ cấp (Beginner)", color: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300" },
  [DictationLevel.ELEMENTARY]: { label: "Cơ bản (Elementary)", color: "bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300" },
  [DictationLevel.INTERMEDIATE]: { label: "Trung cấp (Intermediate)", color: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300" },
  [DictationLevel.UPPER_INTERMEDIATE]: { label: "Trung cao cấp (Upper)", color: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300" },
  [DictationLevel.ADVANCED]: { label: "Cao cấp (Advanced)", color: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300" },
};

export default function AdminDictationsPage() {
  const navigate = useNavigate();
  const { data: dictationsResponse, isLoading } = useGetAdminDictations();
  const { mutateAsync: deleteDictation } = useDeleteAdminDictation();

  const [keyword, setKeyword] = useState("");
  const [levelFilter, setLevelFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | string | null>(null);
  const [previewAudio, setPreviewAudio] = useState<string | null>(null);

  const rawList = ((dictationsResponse as any)?.data ?? dictationsResponse) || [];
  const list = Array.isArray(rawList) ? rawList : [];

  const filtered = list.filter((item: any) => {
    const matchKeyword = !keyword || 
      item.title?.toLowerCase().includes(keyword.toLowerCase()) ||
      item.description?.toLowerCase().includes(keyword.toLowerCase());
    const matchLevel = levelFilter === "ALL" || item.level === levelFilter;
    const matchCategory =
      categoryFilter === "ALL" ||
      (item.category ?? "SHORT_CONVERSATIONS") === categoryFilter;
    return matchKeyword && matchLevel && matchCategory;
  });

  const handleDelete = async () => {
    if (!confirmDeleteId) return;
    const tid = toast.loading("Đang xóa bài nghe...");
    try {
      await deleteDictation(confirmDeleteId);
      toast.success("Đã xóa bài nghe thành công!", { id: tid });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Lỗi khi xóa bài nghe", { id: tid });
    } finally {
      setConfirmDeleteId(null);
    }
  };

  const totalSentences = list.reduce((acc: number, cur: any) => {
    return acc + (cur.sentenceCount || cur.sentences?.length || 0);
  }, 0);

  const audioCount = list.filter(
    (x: any) => (x.audioSource ?? (x.audioUrl ? "UPLOAD" : "TTS")) === "UPLOAD",
  ).length;
  const ttsCount = list.length - audioCount;

  return (
    <div className="flex-1 space-y-6 p-8 pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Headphones className="h-8 w-8 text-primary" />
            Quản lý bài nghe chính tả (Admin)
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Quản trị và tạo các bài luyện nghe chép chính tả chung cho toàn hệ thống
          </p>
        </div>
        <Button onClick={() => navigate("/dictations/create")} className="gap-2 shrink-0">
          <Plus className="h-4 w-4" />
          Tạo bài nghe mới
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-xl text-primary">
              <Headphones className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Tổng bài nghe toàn sàn</p>
              <h3 className="text-2xl font-bold">{list.length}</h3>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-600">
              <HelpCircle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Tổng số câu luyện tập</p>
              <h3 className="text-2xl font-bold">{totalSentences}</h3>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-amber-500/10 rounded-xl text-amber-600">
              <Volume2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-medium">Nguồn âm thanh</p>
              <h3 className="text-2xl font-bold">
                {audioCount} audio · {ttsCount} TTS
              </h3>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Tìm kiếm theo tiêu đề hoặc mô tả..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={categoryFilter} onValueChange={(val: any) => setCategoryFilter(val || "ALL")}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Lọc theo chủ đề" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tất cả chủ đề</SelectItem>
            {Object.entries(DICTATION_CATEGORY_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={levelFilter} onValueChange={(val: any) => setLevelFilter(val || "ALL")}>
          <SelectTrigger className="w-full sm:w-[220px]">
            <SelectValue placeholder="Lọc theo trình độ" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tất cả trình độ</SelectItem>
            <SelectItem value={DictationLevel.BEGINNER}>Sơ cấp (Beginner)</SelectItem>
            <SelectItem value={DictationLevel.ELEMENTARY}>Cơ bản (Elementary)</SelectItem>
            <SelectItem value={DictationLevel.INTERMEDIATE}>Trung cấp (Intermediate)</SelectItem>
            <SelectItem value={DictationLevel.UPPER_INTERMEDIATE}>Trung cao cấp (Upper)</SelectItem>
            <SelectItem value={DictationLevel.ADVANCED}>Cao cấp (Advanced)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Audio player preview popup/bar if playing */}
      {previewAudio && (
        <div className="p-3 bg-muted rounded-lg border flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Volume2 className="h-4 w-4 text-primary animate-pulse" />
            Đang nghe thử audio:
          </div>
          <audio src={previewAudio} controls autoPlay className="h-8 max-w-md w-full" />
          <Button variant="ghost" size="sm" onClick={() => setPreviewAudio(null)}>
            Đóng
          </Button>
        </div>
      )}

      {/* Data Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-16 text-center text-muted-foreground">
              Đang tải danh sách bài nghe...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center">
              <Headphones className="mx-auto h-12 w-12 text-muted-foreground/40 mb-3" />
              <h3 className="text-lg font-semibold">Chưa có bài nghe nào</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
                {keyword || levelFilter !== "ALL"
                  ? "Không tìm thấy bài nghe phù hợp với bộ lọc."
                  : "Bắt đầu tạo bài tập nghe chép chính tả đầu tiên để học viên rèn luyện kỹ năng nghe."}
              </p>
              <Button
                onClick={() => navigate("/dictations/create")}
                className="mt-4 gap-2"
              >
                <Plus className="h-4 w-4" />
                Tạo bài nghe ngay
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">#</TableHead>
                  <TableHead>Tiêu đề bài nghe</TableHead>
                  <TableHead className="w-[180px]">Trình độ</TableHead>
                  <TableHead className="w-[170px]">Chủ đề</TableHead>
                  <TableHead className="w-[120px] text-center">Số câu</TableHead>
                  <TableHead className="w-[120px] text-center">Audio</TableHead>
                  <TableHead className="w-[120px] text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item: any, idx: number) => {
                  const levelCfg = LEVEL_CONFIG[item.level] || {
                    label: item.level,
                    color: "bg-gray-100 text-gray-800",
                  };
                  const count = item.sentenceCount ?? item.sentences?.length ?? 0;
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium text-muted-foreground">
                        {idx + 1}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-foreground">{item.title}</div>
                        {item.description && (
                          <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                            {item.description}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge className={`${levelCfg.color} font-normal border-0`}>
                          {levelCfg.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-normal">
                          {DICTATION_CATEGORY_LABELS[item.category ?? "SHORT_CONVERSATIONS"] ??
                            item.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center font-medium">
                        {count} câu
                      </TableCell>
                      <TableCell className="text-center">
                        {(item.audioSource ?? (item.audioUrl ? "UPLOAD" : "TTS")) === "UPLOAD" && item.audioUrl ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-xs gap-1 text-primary hover:text-primary"
                            onClick={() => setPreviewAudio(item.audioUrl)}
                          >
                            <Play className="h-3.5 w-3.5" />
                            Nghe thử
                          </Button>
                        ) : (
                          <Badge variant="secondary" className="text-[11px] font-normal">
                            Giọng đọc máy
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            onClick={() => navigate(`/dictations/create?editId=${item.id}`)}
                            title="Chỉnh sửa bài nghe"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setConfirmDeleteId(item.id)}
                            title="Xóa bài nghe"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={confirmDeleteId !== null}
        title="Xác nhận xóa bài nghe?"
        description="Hành động này sẽ xóa hoàn toàn bài nghe này khỏi hệ thống. Bạn không thể hoàn tác."
        confirmLabel="Xóa bài nghe"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  );
}
