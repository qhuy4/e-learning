export interface DictationSummary {
  id: number;
  title: string;
  description: string | null;
  level: string;
  category: string;
  audioUrl: string;
  /** UPLOAD: tệp thật · TTS: giọng đọc máy từ transcript. */
  audioSource: "UPLOAD" | "TTS";
  /** Giọng đọc ưu tiên (tên voice của Web Speech API), null = tự chọn. */
  ttsVoice: string | null;
  /** Tốc độ đọc mặc định của bài TTS. */
  ttsRate: number | null;
  sentenceCount: number;
  /** Số câu đã hoàn thành ở phiên luyện trước (resume), null nếu chưa có. */
  userLastPosition: number | null;
}

export interface DictationSentenceDto {
  id: number;
  dictationId: number;
  sentence: string;
  position: number;
  startTime: number;
  endTime: number;
  hint: string | null;
  translation: string | null;
}

export interface DictationDetailDto extends DictationSummary {
  sentences: DictationSentenceDto[];
}

export type DictationView = "LIST" | "PRACTICE";
