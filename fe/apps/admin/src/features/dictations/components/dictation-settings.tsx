import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@fe/components/ui/card";
import { Label } from "@fe/components/ui/label";
import { Input } from "@fe/components/ui/input";
import { Textarea } from "@fe/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@fe/components/ui/select";
import { Button } from "@fe/components/ui/button";
import { Headphones, Play, Sparkles, UploadCloud } from "lucide-react";
import { DictationCategory, DictationLevel, DICTATION_CATEGORY_LABELS } from "../types/dictation.types";
import { AudioUploader } from "./audio-uploader";

const TTS_RATES = [0.75, 0.9, 1, 1.1, 1.25];
const SAMPLE_TEXT = "Hello everyone. Listen carefully and type what you hear.";

export default function DictationSettings({
  title, setTitle, description, setDescription,
  audioFile, setAudioFile, audioUploading, audioProgress,
  audioSource, setAudioSource, ttsVoice, setTtsVoice, ttsRate, setTtsRate,
  level, setLevel,
  category, setCategory
}: any) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const isTts = audioSource === "TTS";
  const selectedVoice =
    ttsVoice && voices.some((voice) => voice.name === ttsVoice) ? ttsVoice : "auto";

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      setVoices(
        window.speechSynthesis
          .getVoices()
          .filter((voice) => voice.lang.toLowerCase().startsWith("en")),
      );
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      window.speechSynthesis.cancel();
    };
  }, []);

  const previewTts = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(SAMPLE_TEXT);
    utterance.lang = "en-US";
    utterance.rate = Number(ttsRate) || 1;
    const voice = voices.find((v) => v.name === ttsVoice);
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cài đặt chung</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>Tên bài tập <span className="text-red-500">*</span></Label>
          <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Nhập tên bài tập..." />
        </div>

        <div className="space-y-2">
          <Label>Nguồn âm thanh</Label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAudioSource?.("UPLOAD")}
              className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors ${
                !isTts
                  ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                  : "border-border hover:border-primary/40"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                <UploadCloud className="h-4 w-4" />
                Tải tệp âm thanh
              </span>
              <span className="text-xs text-muted-foreground">Có bản thu thật (MP3, WAV...)</span>
            </button>
            <button
              type="button"
              onClick={() => setAudioSource?.("TTS")}
              className={`flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors ${
                isTts
                  ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                  : "border-border hover:border-primary/40"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="h-4 w-4" />
                Giọng đọc máy (TTS)
              </span>
              <span className="text-xs text-muted-foreground">Không cần audio, đọc từ transcript</span>
            </button>
          </div>
        </div>

        {!isTts ? (
          <div className="space-y-2">
            <Label>Audio</Label>
            <AudioUploader
              value={audioFile}
              onChange={setAudioFile}
              uploading={audioUploading}
              progress={audioProgress}
            />
            <p className="text-xs text-muted-foreground">
              MP3, WAV, OGG, WebM, M4A - tối đa 50MB. Không có sẵn audio? Chuyển sang "Giọng đọc máy".
            </p>
          </div>
        ) : (
          <div className="space-y-3 rounded-lg border border-dashed border-primary/30 bg-primary/5 p-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Headphones className="h-4 w-4 text-primary" />
              Hệ thống sẽ đọc từng câu bằng giọng máy của trình duyệt.
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Giọng đọc</Label>
              <Select
                value={selectedVoice}
                onValueChange={(value) => setTtsVoice?.(value === "auto" ? null : value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Tự động chọn giọng tiếng Anh" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Tự động chọn giọng tiếng Anh</SelectItem>
                  {voices.map((voice) => (
                    <SelectItem key={`${voice.name}-${voice.lang}`} value={voice.name}>
                      {voice.name} ({voice.lang})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Danh sách giọng đọc phụ thuộc vào trình duyệt và hệ điều hành của người học.
              </p>
            </div>
            <div className="flex items-end gap-2">
              <div className="space-y-2">
                <Label className="text-xs">Tốc độ đọc mặc định</Label>
                <Select
                  value={String(ttsRate ?? 1)}
                  onValueChange={(value) => setTtsRate?.(Number(value))}
                >
                  <SelectTrigger className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TTS_RATES.map((rate) => (
                      <SelectItem key={rate} value={String(rate)}>
                        {rate}x
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button type="button" variant="outline" size="sm" className="gap-2" onClick={previewTts}>
                <Play className="h-3.5 w-3.5" />
                Nghe thử giọng
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Học viên vẫn có thể tăng/giảm tốc độ khi luyện. Thời gian từng câu sẽ được tự căn theo độ dài câu.
            </p>
          </div>
        )}

        <div className="space-y-2">
          <Label>Chủ đề</Label>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(DICTATION_CATEGORY_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={DictationCategory[value as keyof typeof DictationCategory]}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Chủ đề quyết định bài nghe nằm ở nhóm nào trên trang luyện tập của học viên.
          </p>
        </div>
        <div className="space-y-2">
          <Label>Mức độ</Label>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={DictationLevel.BEGINNER}>Sơ cấp (Beginner)</SelectItem>
              <SelectItem value={DictationLevel.ELEMENTARY}>Cơ bản (Elementary)</SelectItem>
              <SelectItem value={DictationLevel.INTERMEDIATE}>Trung cấp (Intermediate)</SelectItem>
              <SelectItem value={DictationLevel.UPPER_INTERMEDIATE}>Trung cao cấp (Upper Intermediate)</SelectItem>
              <SelectItem value={DictationLevel.ADVANCED}>Cao cấp (Advanced)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Mô tả / Hướng dẫn</Label>
          <Textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} />
        </div>
      </CardContent>
    </Card>
  );
}
