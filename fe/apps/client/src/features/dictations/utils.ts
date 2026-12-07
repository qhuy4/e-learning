export const DICTATION_LEVELS = [
  "BEGINNER",
  "ELEMENTARY",
  "INTERMEDIATE",
  "UPPER_INTERMEDIATE",
  "ADVANCED",
] as const;

export const LEVEL_LABELS: Record<string, string> = {
  BEGINNER: "A1 · Mới bắt đầu",
  ELEMENTARY: "A2 · Sơ cấp",
  INTERMEDIATE: "B1 · Trung cấp",
  UPPER_INTERMEDIATE: "B2 · Trung cao cấp",
  ADVANCED: "C1 · Cao cấp",
};

export const LEVEL_SHORT_LABELS: Record<string, string> = {
  BEGINNER: "A1",
  ELEMENTARY: "A2",
  INTERMEDIATE: "B1",
  UPPER_INTERMEDIATE: "B2",
  ADVANCED: "C1",
};

export const CATEGORY_LABELS: Record<string, string> = {
  SHORT_CONVERSATIONS: "Giao tiếp hàng ngày",
  TOEIC: "TOEIC Listening",
  IELTS: "IELTS Listening",
};

export const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  SHORT_CONVERSATIONS: "Hội thoại tiếng Anh trong các tình huống giao tiếp hằng ngày.",
  TOEIC: "Đoạn hội thoại & độc thoại thường gặp trong đề thi TOEIC Listening.",
  IELTS: "Trích đoạn nghe theo format IELTS Listening (điền thông tin, hội thoại, bài thuyết trình).",
};

export const LEVEL_ORDER: string[] = [
  "BEGINNER",
  "ELEMENTARY",
  "INTERMEDIATE",
  "UPPER_INTERMEDIATE",
  "ADVANCED",
];

export function levelLabel(level: string): string {
  return LEVEL_LABELS[level] ?? level;
}

export function levelShortLabel(level: string): string {
  return LEVEL_SHORT_LABELS[level] ?? level;
}

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? "Chủ đề khác";
}

/** Biến audio_url trong DB (URL tuyệt đối hoặc key R2) thành URL phát được. */
export function resolveAudioUrl(audioUrl: string | null | undefined): string | null {
  if (!audioUrl) return null;
  if (/^https?:\/\//i.test(audioUrl)) return audioUrl;
  const base = import.meta.env.VITE_API_URL ?? "http://localhost:3001";
  const key = audioUrl.replace(/^storage\//, "").replace(/^\//, "");
  return `${base}/storage/${key}`;
}

export function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/[^\p{L}\p{N}'-]+/gu, "");
}

export function tokenize(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

export type DiffKind = "correct" | "wrong" | "extra";

export interface DiffToken {
  text: string;
  kind: DiffKind;
}

export interface SentenceDiff {
  tokens: DiffToken[];
  correctCount: number;
  targetCount: number;
  wordAccuracy: number;
  /** Chỉ số (theo thứ tự từ) trong câu người dùng gõ bị sai/thừa. */
  wrongUserIdx: number[];
  /** Chỉ số (theo thứ tự từ) trong câu đích mà người dùng chưa gõ đúng. */
  wrongTargetIdx: number[];
}

/** So sánh câu người dùng gõ với câu gốc theo từng từ (LCS), giống cơ chế tô màu của DailyDictation. */
export function diffSentence(userText: string, targetText: string): SentenceDiff {
  const target = tokenize(targetText);
  const user = tokenize(userText);
  const tNorm = target.map(normalizeWord);
  const uNorm = user.map(normalizeWord);
  const n = tNorm.length;
  const m = uNorm.length;

  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] =
        tNorm[i] === uNorm[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const tokens: DiffToken[] = [];
  const wrongUserIdx: number[] = [];
  const wrongTargetIdx: number[] = [];
  let i = 0;
  let j = 0;
  let correctCount = 0;
  while (i < n && j < m) {
    if (tNorm[i] === uNorm[j]) {
      tokens.push({ text: target[i], kind: "correct" });
      correctCount++;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      tokens.push({ text: target[i], kind: "wrong" });
      wrongTargetIdx.push(i);
      i++;
    } else {
      tokens.push({ text: user[j], kind: "extra" });
      wrongUserIdx.push(j);
      j++;
    }
  }
  while (i < n) {
    tokens.push({ text: target[i], kind: "wrong" });
    wrongTargetIdx.push(i);
    i++;
  }
  while (j < m) {
    tokens.push({ text: user[j], kind: "extra" });
    wrongUserIdx.push(j);
    j++;
  }

  const wordAccuracy = n > 0 ? Math.round((correctCount / n) * 100) : 0;
  return { tokens, correctCount, targetCount: n, wordAccuracy, wrongUserIdx, wrongTargetIdx };
}

/** Danh sách từ người học nghe sai/bỏ sót (không trùng lặp), kèm câu chứa nó. */
export function collectWrongWords(
  diffs: { sentence: string; diff: SentenceDiff }[],
): { word: string; sentence: string }[] {
  const seen = new Set<string>();
  const result: { word: string; sentence: string }[] = [];
  for (const { sentence, diff } of diffs) {
    for (const token of diff.tokens) {
      if (token.kind !== "wrong") continue;
      const clean = normalizeWord(token.text);
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      result.push({ word: token.text, sentence });
    }
  }
  return result;
}

/** Danh sách giọng đọc tiếng Anh sẵn có của trình duyệt (có thể rỗng lúc mới tải). */
export function getEnglishVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((voice) => voice.lang.toLowerCase().startsWith("en"));
}

function pickEnglishVoice(voiceName?: string | null): SpeechSynthesisVoice | null {
  const voices = getEnglishVoices();
  if (voiceName) {
    const exact = voices.find((v) => v.name === voiceName);
    if (exact) return exact;
  }
  return (
    voices.find((v) => v.lang === "en-US" && /google|natural/i.test(v.name)) ??
    voices.find((v) => v.lang === "en-US") ??
    voices[0] ??
    null
  );
}

/** Phát câu bằng Web Speech API — dùng cho bài nghe chưa có file audio thật. */
export function speakText(
  text: string,
  rate: number,
  onEnd?: () => void,
  voiceName?: string | null,
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onEnd?.();
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = Math.min(Math.max(rate, 0.4), 1.6);
  const voice = pickEnglishVoice(voiceName);
  if (voice) utterance.voice = voice;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }
  window.speechSynthesis.speak(utterance);
}

export function stopSpeech(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}
