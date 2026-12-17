import { useCallback, useEffect, useRef } from "react";
import { examService } from "../services/exam.service";
import { readSessionAttempt, writeSessionAttempt } from "./exam-session";

export function usePracticeAttempt(examId: number | null, attemptKey: string) {
  const attemptPromiseRef = useRef<Promise<number> | null>(null);

  // Đổi đề giữa chừng (URL examId khác đi) → quẳng promise của đề cũ.
  useEffect(() => {
    attemptPromiseRef.current = null;
  }, [examId, attemptKey]);

  const startAttempt = useCallback((): Promise<number> => {
    if (examId === null) {
      return Promise.reject(new Error("Không có đề thi API để tạo lượt thi"));
    }
    const storedAttemptId = readSessionAttempt(attemptKey, examId);
    if (storedAttemptId !== null) return Promise.resolve(storedAttemptId);
    if (!attemptPromiseRef.current) {
      attemptPromiseRef.current = examService
        .start(examId)
        .then((attempt) => {
          writeSessionAttempt(attemptKey, examId, attempt.id);
          return attempt.id;
        })
        .catch((error) => {
          attemptPromiseRef.current = null;
          throw error;
        });
    }
    return attemptPromiseRef.current;
  }, [examId, attemptKey]);

  const clearAttempt = useCallback(() => {
    attemptPromiseRef.current = null;
    writeSessionAttempt(attemptKey, 0, null);
  }, [attemptKey]);

  return { startAttempt, clearAttempt };
}
