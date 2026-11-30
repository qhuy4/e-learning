export const DictationLevel = {
  BEGINNER: 'BEGINNER',
  ELEMENTARY: 'ELEMENTARY',
  INTERMEDIATE: 'INTERMEDIATE',
  UPPER_INTERMEDIATE: 'UPPER_INTERMEDIATE',
  ADVANCED: 'ADVANCED'
} as const;

export type DictationLevel = (typeof DictationLevel)[keyof typeof DictationLevel];

export const DictationAudioSource = {
  UPLOAD: 'UPLOAD',
  TTS: 'TTS',
} as const;

export type DictationAudioSource = (typeof DictationAudioSource)[keyof typeof DictationAudioSource];

export interface DictationSentence {
  id?: string;
  dictationId?: string;
  sentence: string;
  startTime: number;
  endTime: number;
  position: number;
  hint?: string | null;
}

export interface Dictation {
  id?: string;
  title: string;
  description?: string | null;
  audioUrl?: string | null;
  /** UPLOAD: dùng tệp audio tải lên · TTS: đọc transcript bằng giọng máy. */
  audioSource?: DictationAudioSource;
  /** Tên giọng đọc trình duyệt (Web Speech API), null = tự chọn giọng tiếng Anh. */
  ttsVoice?: string | null;
  /** Tốc độ đọc mặc định cho TTS (0.5 - 1.5). */
  ttsRate?: number | null;
  level: DictationLevel;
  createdBy?: string;
  sentences?: DictationSentence[];
  sentenceCount?: number;
}
