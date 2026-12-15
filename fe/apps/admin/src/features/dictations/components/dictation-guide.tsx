import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@fe/components/ui/card";
import { ChevronDown, ChevronRight, Info } from "lucide-react";

export default function DictationGuide() {
  const [open, setOpen] = useState(false);

  return (
    <Card className="border-dashed">
      <CardHeader
        className="cursor-pointer select-none py-3"
        onClick={() => setOpen(!open)}
      >
        <CardTitle className="text-sm font-medium flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
          {open ? (
            <ChevronDown className="h-4 w-4 shrink-0" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0" />
          )}
          <Info className="h-4 w-4 shrink-0" />
          Hướng dẫn tạo bài nghe chép chính tả
        </CardTitle>
      </CardHeader>
      {open && (
        <CardContent className="pt-0 pb-4 space-y-4 text-sm text-muted-foreground">
          <div className="space-y-2">
            <p className="font-medium text-foreground">Các bước thực hiện:</p>
            <ol className="list-decimal list-inside space-y-1.5">
              <li>
                <span className="font-medium text-foreground">Chọn nguồn âm thanh</span>{" "}
                - <span className="font-medium">Tải tệp âm thanh</span> nếu bạn có bản thu thật (MP3, WAV, OGG, WebM, M4A, tối đa 50MB), hoặc{" "}
                <span className="font-medium">Giọng đọc máy (TTS)</span> nếu chỉ có transcript. Không bắt buộc phải có tệp audio.
              </li>
              <li>
                <span className="font-medium text-foreground">Nhập nội dung từng câu</span>{" "}
                - Dùng ô &quot;Nội dung câu (English)&quot; để nhập văn bản học viên cần chép.
              </li>
              <li>
                <span className="font-medium text-foreground">Căn thời gian</span>{" "}
                - Chỉ cần khi dùng tệp audio: đặt <code className="px-1 py-0.5 rounded bg-muted text-xs font-mono">start_time</code> và{" "}
                <code className="px-1 py-0.5 rounded bg-muted text-xs font-mono">end_time</code> (giây). Với TTS, hệ thống tự căn thời gian và bạn có thể chọn giọng đọc, tốc độ.
              </li>
              <li>
                <span className="font-medium text-foreground">Nhập nhanh</span>{" "}
                - Dùng <span className="font-medium">&quot;Dán Transcript&quot;</span> để tách tự động từ văn bản dài, hoặc{" "}
                <span className="font-medium">&quot;Import Excel&quot;</span> khi đã có sẵn danh sách câu.
              </li>
              <li>
                <span className="font-medium text-foreground">Kiểm tra &amp; lưu</span>{" "}
                - Xem lại nội dung, vị trí rồi bấm &quot;Lưu bài nghe&quot;.
              </li>
            </ol>
          </div>

          <div className="space-y-2">
            <p className="font-medium text-foreground">Giải thích các trường:</p>
            <ul className="space-y-1.5">
              <li className="flex gap-2">
                <code className="shrink-0 px-1.5 py-0.5 rounded bg-muted text-xs font-mono">audio_source</code>
                <span>- <span className="font-medium">UPLOAD</span> dùng tệp âm thanh tải lên, <span className="font-medium">TTS</span> đọc transcript bằng giọng máy của trình duyệt.</span>
              </li>
              <li className="flex gap-2">
                <code className="shrink-0 px-1.5 py-0.5 rounded bg-muted text-xs font-mono">tts_voice</code>
                <span>- Giọng đọc ưu tiên cho bài TTS (danh sách phụ thuộc trình duyệt/hệ điều hành). Để trống = tự chọn giọng tiếng Anh.</span>
              </li>
              <li className="flex gap-2">
                <code className="shrink-0 px-1.5 py-0.5 rounded bg-muted text-xs font-mono">tts_rate</code>
                <span>- Tốc độ đọc mặc định khi luyện (0.75x - 1.25x). Học viên vẫn đổi được tốc độ khi nghe.</span>
              </li>
              <li className="flex gap-2">
                <code className="shrink-0 px-1.5 py-0.5 rounded bg-muted text-xs font-mono">start_time</code>
                <span>- Thời điểm bắt đầu câu nói trong audio tải lên (giây). Vd: 0, 5, 12...</span>
              </li>
              <li className="flex gap-2">
                <code className="shrink-0 px-1.5 py-0.5 rounded bg-muted text-xs font-mono">end_time</code>
                <span>- Thời điểm kết thúc câu nói trong audio. Phải lớn hơn start_time.</span>
              </li>
              <li className="flex gap-2">
                <code className="shrink-0 px-1.5 py-0.5 rounded bg-muted text-xs font-mono">hint</code>
                <span>- Gợi ý cho học viên (không bắt buộc). Vd: bản dịch, ghi chú...</span>
              </li>
            </ul>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
