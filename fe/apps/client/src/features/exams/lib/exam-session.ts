export function parsePositiveInt(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function readSessionNumber(key: string): number | null {
  try {
    return parsePositiveInt(window.sessionStorage.getItem(key));
  } catch {
    return null;
  }
}

export function writeSessionNumber(key: string, value: number | null): void {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, String(value));
  } catch {
    /* storage unavailable (private mode) — cứ tiếp tục ở chế độ không persist */
  }
}

/**
 * Attempt đang dở dang lưu dạng "examId:attemptId" để KHÔNG BAO GIỜ nộp nhầm
 * đáp án của đề A vào lượt thi của đề B (server sẽ bỏ mọi câu hỏi lạ).
 */
export function readSessionAttempt(key: string, examId: number | null): number | null {
  if (examId === null) return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw || !raw.includes(":")) return null;
    const [examPart, attemptPart] = raw.split(":");
    const storedExam = Number(examPart);
    const attempt = Number(attemptPart);
    if (storedExam !== examId) return null;
    return Number.isInteger(attempt) && attempt > 0 ? attempt : null;
  } catch {
    return null;
  }
}

export function writeSessionAttempt(key: string, examId: number, attemptId: number | null): void {
  try {
    if (attemptId === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, `${examId}:${attemptId}`);
  } catch {
    /* storage unavailable — rơi về trạng thái chưa có lượt thi */
  }
}
