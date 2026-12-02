import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router";
import { Button } from "@fe/components/ui/button";
import { ChevronLeft, Loader2, Save } from "lucide-react";
import { useCreateAdminDictation, useUpdateAdminDictation, useGetAdminDictationById } from "../hooks/use-admin-dictations";
import type { Dictation, DictationSentence, DictationAudioSource, DictationCategory } from "../types/dictation.types";
import { DictationCategory as DictationCategories, DictationLevel } from "../types/dictation.types";
import { toast } from "sonner";
import DictationSettings from "../components/dictation-settings";
import DictationSentenceList from "../components/dictation-sentence-list";
import DictationGuide from "../components/dictation-guide";

export default function AdminCreateDictationPage() {
  const [searchParams] = useSearchParams();
  const editId = searchParams.get("editId");
  const navigate = useNavigate();

  const { data: dictationResponse, isLoading: isLoadingDictation } = useGetAdminDictationById(editId || undefined);
  const { mutateAsync: createDictation, isPending: isCreating } = useCreateAdminDictation();
  const { mutateAsync: updateDictation, isPending: isUpdating } = useUpdateAdminDictation();
  const isSaving = isCreating || isUpdating;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [audioFile, setAudioFile] = useState<File | string | undefined>(undefined);
  const [audioSource, setAudioSource] = useState<DictationAudioSource>("UPLOAD");
  const [ttsVoice, setTtsVoice] = useState<string | null>(null);
  const [ttsRate, setTtsRate] = useState(1);
  const [level, setLevel] = useState<DictationLevel>(DictationLevel.BEGINNER);
  const [category, setCategory] = useState<DictationCategory>(DictationCategories.SHORT_CONVERSATIONS);
  const [sentences, setSentences] = useState<DictationSentence[]>([]);

  useEffect(() => {
    if (dictationResponse?.data ?? dictationResponse) {
      const d = (dictationResponse.data ?? dictationResponse) as Dictation;
      setTitle(d.title || "");
      setDescription(d.description || "");
      setAudioFile(d.audioUrl || "");
      const source: DictationAudioSource =
        d.audioSource === "TTS" || !d.audioUrl ? "TTS" : "UPLOAD";
      setAudioSource(source);
      setTtsVoice(d.ttsVoice ?? null);
      setTtsRate(d.ttsRate ?? 1);
      setLevel(d.level || DictationLevel.BEGINNER);
      setCategory((d.category as DictationCategory) || DictationCategories.SHORT_CONVERSATIONS);
      if (d.sentences) setSentences(d.sentences);
    }
  }, [dictationResponse]);

  const goBack = () => {
    navigate("/dictations");
  };

  const hasAudio = audioFile instanceof File || (typeof audioFile === "string" && audioFile.length > 0);

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error("Vui lòng nhập tên bài tập.");
      return;
    }
    if (!hasAudio && audioSource === "UPLOAD") {
      toast.error("Vui lòng tải lên file audio hoặc chọn nguồn 'Giọng đọc máy (TTS)'.");
      return;
    }
    if (sentences.length === 0) {
      toast.error("Vui lòng thêm ít nhất 1 câu.");
      return;
    }

    const payload: Dictation = {
      title: title.trim(),
      description: description.trim() || null,
      audioUrl: audioSource === "UPLOAD" && typeof audioFile === "string" ? audioFile : null,
      audioSource,
      ttsVoice: audioSource === "TTS" ? ttsVoice : null,
      ttsRate: audioSource === "TTS" ? ttsRate : null,
      level,
      category,
      sentences: sentences.map((s, i) => ({ ...s, position: i + 1 })),
    };

    const audioFileObj = audioSource === "UPLOAD" && audioFile instanceof File ? audioFile : undefined;

    const tid = toast.loading(
      editId ? "Đang cập nhật Dictation..." : "Đang tạo Dictation...",
    );

    try {
      if (editId) {
        await updateDictation({ id: editId, data: payload, audioFile: audioFileObj });
        toast.success("Đã cập nhật bài nghe thành công!", { id: tid });
      } else {
        await createDictation({ data: payload, audioFile: audioFileObj });
        toast.success("Đã tạo bài nghe thành công!", { id: tid });
      }
      goBack();
    } catch (error: any) {
      // toast.loading có duration = Infinity: chỉ đóng được khi cập nhật lại
      // bằng chính id của nó. Quên { id: tid } ở nhánh lỗi thì popup xoay mãi.
      toast.error(
        error?.response?.data?.message || error?.message || "Có lỗi xảy ra",
        { id: tid },
      );
    }
  };

  if (isLoadingDictation) {
    return (
      <div className="flex-1 space-y-4 p-8 pt-6">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={goBack}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <p>Đang tải dữ liệu...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between space-y-2">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={goBack}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="text-3xl font-bold tracking-tight">
            {editId ? "Chỉnh sửa bài Nghe chép chính tả" : "Tạo bài Nghe chép chính tả (Admin)"}
          </h2>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" onClick={goBack} disabled={isSaving}>Hủy</Button>
          <Button onClick={handleSave} disabled={isSaving} className="gap-2">
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang lưu...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Lưu bài nghe
              </>
            )}
          </Button>
        </div>
      </div>

      <DictationGuide />

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-4">
          <DictationSettings
            title={title} setTitle={setTitle}
            description={description} setDescription={setDescription}
            audioFile={audioFile} setAudioFile={setAudioFile}
            audioSource={audioSource} setAudioSource={setAudioSource}
            ttsVoice={ttsVoice} setTtsVoice={setTtsVoice}
            ttsRate={ttsRate} setTtsRate={setTtsRate}
            level={level} setLevel={setLevel}
            category={category} setCategory={setCategory}
          />
        </div>
        <div className="col-span-8">
          <DictationSentenceList
            sentences={sentences}
            onChange={setSentences}
            audioSource={audioSource}
          />
        </div>
      </div>
    </div>
  );
}
