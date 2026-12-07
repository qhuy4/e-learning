import { useEffect, useRef, useCallback } from 'react';
import { useUpdateLessonProgress } from './use-learning';

interface UseVideoProgressOptions {
  courseId: number;
  lessonId: number;
  enabled?: boolean;
}

const HEARTBEAT_INTERVAL = 15_000;

type ProgressSnapshot = {
  courseId: number;
  lessonId: number;
  watchSeconds: number;
  progressPercent: number;
};

export const useVideoProgress = ({
  courseId,
  lessonId,
  enabled = true,
}: UseVideoProgressOptions) => {
  const latestRef = useRef<ProgressSnapshot | null>(null);
  const lastRequestRef = useRef<{
    snapshot: ProgressSnapshot;
    sentAt: number;
    failed: boolean;
  } | null>(null);
  const { mutateAsync: sendProgress } = useUpdateLessonProgress();

  const flushProgress = useCallback(() => {
    const data = latestRef.current;
    if (!data || data.courseId !== courseId || data.lessonId !== lessonId) return;

    const last = lastRequestRef.current;
    if (
      last && !last.failed && last.snapshot.courseId === courseId &&
      last.snapshot.lessonId === lessonId && last.snapshot.watchSeconds >= data.watchSeconds &&
      last.snapshot.progressPercent >= data.progressPercent
    ) return;

    const request = { snapshot: data, sentAt: Date.now(), failed: false };
    lastRequestRef.current = request;
    void sendProgress(data).catch(() => {
      request.failed = true;
    });
  }, [courseId, lessonId, sendProgress]);

  const handleProgressUpdate = useCallback(
    ({ currentTime, duration }: { currentTime: number; duration: number }, flush = false) => {
      if (!enabled || !courseId || !lessonId ||
          !Number.isFinite(duration) || duration <= 0 ||
          !Number.isFinite(currentTime) || currentTime <= 0) return;

      const current = latestRef.current;
      if (current?.courseId !== courseId || current.lessonId !== lessonId || current.progressPercent < 100) {
        latestRef.current = {
          courseId,
          lessonId,
          watchSeconds: Math.floor(currentTime),
          progressPercent: Math.min(99, Math.floor((currentTime / duration) * 100)),
        };
      }

      const last = lastRequestRef.current;
      if (flush || last?.snapshot.lessonId !== lessonId || last.snapshot.courseId !== courseId ||
          Date.now() - last.sentAt >= HEARTBEAT_INTERVAL) flushProgress();
    },
    [courseId, lessonId, enabled, flushProgress],
  );

  const handleVideoEnd = useCallback((duration: number) => {
    if (!enabled || !courseId || !lessonId || !Number.isFinite(duration) || duration <= 0) return;

    latestRef.current = {
      courseId,
      lessonId,
      // The API stores whole seconds. Keep the final fraction when playback actually ends.
      watchSeconds: Math.ceil(duration),
      progressPercent: 100,
    };
    flushProgress();
  }, [courseId, lessonId, enabled, flushProgress]);

  useEffect(() => {
    if (!enabled) return;

    const handleBeforeUnload = () => flushProgress();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushProgress();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      flushProgress();
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, flushProgress]);

  return { handleProgressUpdate, handleVideoEnd };
};
