export interface DictionaryEntry {
  word?: string;
  phonetic?: string;
  phonetics?: { text?: string; audio?: string }[];
  meanings?: {
    partOfSpeech?: string;
    definitions?: { definition?: string; example?: string }[];
  }[];
}

export interface DictionaryInfo {
  word: string;
  phonetic: string | null;
  audioUrl: string | null;
  meanings: { partOfSpeech: string; definitions: string[] }[];
}

/** Tra từ bằng dictionaryapi.dev. Trả null khi không tìm thấy (từ lóng, tên riêng...). */
export async function lookupDictionary(word: string): Promise<DictionaryInfo | null> {
  const res = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.toLowerCase())}`,
  );
  if (!res.ok) return null;

  const json = (await res.json()) as DictionaryEntry[];
  const entry = Array.isArray(json) ? json[0] : null;
  if (!entry) return null;

  return {
    word: entry.word ?? word,
    phonetic: entry.phonetic ?? entry.phonetics?.find((p) => p.text)?.text ?? null,
    audioUrl: entry.phonetics?.find((p) => p.audio)?.audio ?? null,
    meanings: (entry.meanings ?? []).slice(0, 3).map((m) => ({
      partOfSpeech: m.partOfSpeech ?? "",
      definitions: (m.definitions ?? [])
        .map((d) => d.definition ?? "")
        .filter(Boolean)
        .slice(0, 2),
    })),
  };
}

/** Gợi ý phiên âm + nghĩa tiếng Anh để điền sẵn vào form Flashcard. */
export function dictionarySuggestion(info: DictionaryInfo | null): {
  definition?: string;
  pronunciation?: string;
} {
  if (!info) return {};
  const definition = info.meanings
    .slice(0, 2)
    .map((m) => {
      const first = m.definitions[0];
      if (!first) return "";
      return m.partOfSpeech ? `(${m.partOfSpeech}) ${first}` : first;
    })
    .filter(Boolean)
    .join("; ");
  return {
    definition: definition || undefined,
    pronunciation: info.phonetic ?? undefined,
  };
}
