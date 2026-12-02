export type DictationAudioSource = 'UPLOAD' | 'TTS';

/**
 * Chủ đề của kho luyện nghe dùng chung. Khớp với nhãn hiển thị ở hub học viên
 * (fe/apps/client/src/features/dictations/utils.ts).
 */
export const DICTATION_CATEGORIES = ['SHORT_CONVERSATIONS', 'TOEIC', 'IELTS'] as const;
export const DEFAULT_DICTATION_CATEGORY = 'SHORT_CONVERSATIONS';

export function normalizeCategory(value: unknown): string {
  if (typeof value === 'string') {
    const category = value.trim().toUpperCase();
    if ((DICTATION_CATEGORIES as readonly string[]).includes(category)) return category;
  }
  return DEFAULT_DICTATION_CATEGORY;
}

export const ALLOWED_AUDIO_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/webm',
  'audio/x-m4a',
  'audio/mp4',
];

export const MAX_AUDIO_SIZE = 50 * 1024 * 1024; // 50MB
export const DEFAULT_TTS_RATE = 1;
export const MIN_TTS_RATE = 0.5;
export const MAX_TTS_RATE = 1.5;

/** Chỉ nhận UPLOAD/TTS; giá trị lạ trả về null để handler tự suy luận. */
export function parseAudioSource(value: unknown): DictationAudioSource | null {
  return value === 'TTS' || value === 'UPLOAD' ? value : null;
}

export function normalizeTtsRate(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_TTS_RATE;
  return Math.round(Math.min(MAX_TTS_RATE, Math.max(MIN_TTS_RATE, n)) * 100) / 100;
}

export function normalizeTtsVoice(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const voice = value.trim();
  return voice ? voice.slice(0, 255) : null;
}

/**
 * Với bài dùng giọng đọc máy, mỗi câu được đọc độc lập nên thời gian
 * bắt đầu/kết thúc chỉ mang tính ước lượng. Tự căn theo độ dài câu và
 * tốc độ đọc để dữ liệu luôn hợp lệ (start < end) dù người tạo bỏ trống.
 */
export function withTtsTimings<T extends { sentence?: string }>(
  sentences: T[],
  rate: number,
): (T & { startTime: number; endTime: number })[] {
  if (!Array.isArray(sentences)) return [];
  const safeRate = Math.max(rate, MIN_TTS_RATE);
  let cursor = 0;
  return sentences.map((sentence) => {
    const wordCount = String(sentence?.sentence ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    // ~2.6 từ/giây ở tốc độ 1x, tối thiểu 2 giây mỗi câu.
    const duration = Math.max(2, Math.round(wordCount / 2.6 / safeRate));
    const startTime = cursor;
    const endTime = startTime + duration;
    cursor = endTime;
    return { ...sentence, startTime, endTime };
  });
}
