import { api } from "@/shared/lib/axios";
import type { DictationDetailDto, DictationSummary } from "../types";

function unwrap<T>(res: { data: { data: T } }): T {
  return res.data.data;
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalizeSummary(raw: Record<string, unknown>): DictationSummary {
  const audioUrl = String(raw.audioUrl ?? "");
  const audioSource =
    raw.audioSource === "TTS" || !audioUrl ? ("TTS" as const) : ("UPLOAD" as const);
  return {
    id: Number(raw.id),
    title: String(raw.title ?? ""),
    description: raw.description == null ? null : String(raw.description),
    level: String(raw.level ?? "BEGINNER"),
    category: String(raw.category ?? "SHORT_CONVERSATIONS"),
    audioUrl,
    audioSource,
    ttsVoice: raw.ttsVoice == null ? null : String(raw.ttsVoice),
    ttsRate: toNumberOrNull(raw.ttsRate),
    sentenceCount: Number(raw.sentenceCount ?? 0),
    userLastPosition: toNumberOrNull(raw.userLastPosition),
  };
}

function normalizeDetail(raw: Record<string, unknown>): DictationDetailDto {
  const base = normalizeSummary(raw);
  const sentences = (Array.isArray(raw.sentences) ? raw.sentences : []).map(
    (s: Record<string, unknown>) => ({
      id: Number(s.id),
      dictationId: Number(s.dictationId),
      sentence: String(s.sentence ?? ""),
      position: Number(s.position ?? 0),
      startTime: Number(s.startTime ?? 0),
      endTime: Number(s.endTime ?? 0),
      hint: s.hint == null ? null : String(s.hint),
      translation: s.translation == null ? null : String(s.translation),
    }),
  );
  return { ...base, sentences };
}

export const dictationService = {
  async list(): Promise<DictationSummary[]> {
    const res = await api.get("/student/dictations");
    const rows = unwrap<Record<string, unknown>[]>(res) ?? [];
    return rows.map(normalizeSummary);
  },

  async detail(id: number): Promise<DictationDetailDto> {
    const res = await api.get(`/student/dictations/${id}`);
    return normalizeDetail(unwrap<Record<string, unknown>>(res));
  },

  async saveProgress(id: number, lastPosition: number, reset = false): Promise<void> {
    await api.put(`/student/dictations/${id}/progress`, { lastPosition, reset });
  },
};
