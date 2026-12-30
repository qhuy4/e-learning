import { useEffect, useRef, useState } from "react";
import type { ComponentPropsWithRef } from "react";

export type PracticeAudioStatus = "idle" | "playing" | "paused" | "ended";

export function usePracticeAudio({ src, durationSec, replay, tickMs }: {
  src?: string;
  durationSec: number;
  replay: boolean;
  tickMs: number;
}) {
  const [status, setStatus] = useState<PracticeAudioStatus>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [realDuration, setRealDuration] = useState<number | null>(null);
  const [useReal, setUseReal] = useState(Boolean(src));
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const duration = useReal && realDuration ? realDuration : durationSec;

  /** Player mô phỏng — chỉ chạy khi không có audio thật đang hoạt động. */
  useEffect(() => {
    if (useReal || status !== "playing") return;
    timerRef.current = window.setInterval(() => {
      setElapsed((prev) => {
        const next = prev + tickMs / 1000;
        if (next >= durationSec) {
          setStatus("ended");
          return durationSec;
        }
        return next;
      });
    }, tickMs);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, [status, durationSec, useReal, tickMs]);

  const [currentSrc, setCurrentSrc] = useState(src);
  if (currentSrc !== src) {
    setCurrentSrc(src);
    setStatus("idle");
    setElapsed(0);
    setRealDuration(null);
    setUseReal(Boolean(src));
  }

  const toggle = () => {
    const audio = audioRef.current;
    // Chế độ replay (xem sau thi): hết lượt vẫn nghe lại được từ đầu.
    if (status === "ended") {
      if (!replay) return;
      setElapsed(0);
      if (audio) audio.currentTime = 0;
      if (useReal && audio) {
        audio
          .play()
          .then(() => setStatus("playing"))
          .catch(() => {
            setUseReal(false);
            setStatus("playing");
          });
        return;
      }
      setStatus("playing");
      return;
    }
    if (useReal && audio) {
      if (status === "playing") {
        audio.pause();
        setStatus("paused");
        return;
      }
      audio
        .play()
        .then(() => setStatus("playing"))
        .catch(() => {
          // File lỗi / trình duyệt chặn → rơi về mô phỏng theo durationSec.
          setUseReal(false);
          setStatus("playing");
        });
      return;
    }
    if (status === "idle" || status === "paused") setStatus("playing");
    else if (status === "playing") setStatus("paused");
  };

  const audioProps: ComponentPropsWithRef<"audio"> = {
    ref: audioRef,
    src,
    preload: "metadata",
    onLoadedMetadata: (event) => {
      const nextDuration = event.currentTarget.duration;
      if (Number.isFinite(nextDuration) && nextDuration > 0) setRealDuration(nextDuration);
    },
    onTimeUpdate: (event) => setElapsed(event.currentTarget.currentTime),
    onEnded: () => setStatus("ended"),
    onError: () => {
      setUseReal(false);
      setStatus((previous) => previous === "playing" ? "playing" : "idle");
    },
    className: "hidden",
  };

  return { status, elapsed, duration, toggle, audioRef, useReal, audioProps };
}
