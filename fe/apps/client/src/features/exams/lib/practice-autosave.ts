function autoKey(kind: string, examId: number | null): string {
  return `exam:auto:${kind}:${examId ?? "mock"}`;
}

export function readAutoSave<T>(kind: string, examId: number | null, fallback: T): T {
  try {
    const raw = window.sessionStorage.getItem(autoKey(kind, examId));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeAutoSave(kind: string, examId: number | null, value: unknown): void {
  try {
    window.sessionStorage.setItem(autoKey(kind, examId), JSON.stringify(value));
  } catch {
    /* storage unavailable (private mode) */
  }
}

/** Nộp bài xong → xoá bản lưu để lượt thi mới bắt đầu sạch. */
export function clearAutoSaveKinds(examId: number | null, kinds: readonly string[]): void {
  try {
    kinds.forEach((kind) =>
      window.sessionStorage.removeItem(autoKey(kind, examId)),
    );
  } catch {
    /* storage unavailable */
  }
}
