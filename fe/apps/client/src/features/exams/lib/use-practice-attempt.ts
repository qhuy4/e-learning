import { useCallback, useEffect, useRef, useState } from "react";
import { examService } from "../services/exam.service";
import { readSessionAttempt, writeSessionAttempt } from "./exam-session";

export function usePracticeAttempt(examId: number | null, attemptKey: string) {
  const [attemptId, setAttemptId] = useState<number | null>(() => readSessionAttempt(attemptKey, examId));
  const attemptPromiseRef = useRef<Promise<number> | null>(null);

  const startAttempt = useCallback((): Promise<number> => {
    if (examId === null) {
      return Promise.reject(new Error("Không có đề thi API để tạo lượt thi"));
    }
    if (attemptId !== null) return Promise.resolve(attemptId);
    if (!attemptPromiseRef.current) {
      attemptPromiseRef.current = examService
        .start(examId)
        .then((attempt) => {
          setAttemptId(attempt.id);
          writeSessionAttempt(attemptKey, examId, attempt.id);
          return attempt.id;
        })
        .catch((error) => {
          attemptPromiseRef.current = null;
          throw error;
        });
    }
    return attemptPromiseRef.current;
  }, [examId, attemptId, attemptKey]);

  const clearAttempt = useCallback(() => {
    attemptPromiseRef.current = null;
    setAttemptId(null);
    writeSessionAttempt(attemptKey, 0, null);
  }, [attemptKey]);

  // Đổi đề giữa chừng (URL examId khác đi) → quẳng attempt/promise của đề cũ.
  useEffect(() => {
    attemptPromiseRef.current = null;
    setAttemptId(readSessionAttempt(attemptKey, examId));
  }, [examId, attemptKey]);

  return { startAttempt, clearAttempt };
}
