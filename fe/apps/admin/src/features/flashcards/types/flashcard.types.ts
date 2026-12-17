export interface FlashcardSet {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  level?: string | null;
  category: string;
  isSystem: boolean;
  isPublished: boolean;
  createdAt: string;
  cardCount: number;
}

export interface FlashcardItem {
  id: number;
  setId: number;
  term: string;
  definition: string;
  pronunciation?: string | null;
  exampleSentence?: string | null;
  exampleTranslation?: string | null;
  position: number;
}

export interface CreateFlashcardSetPayload {
  code: string;
  title: string;
  description?: string;
  level?: string;
  category?: string;
}

export interface UpdateFlashcardSetPayload {
  title?: string;
  description?: string;
  level?: string;
  category?: string;
  isPublished?: boolean;
}

export interface UpsertFlashcardItemPayload {
  term: string;
  definition: string;
  pronunciation?: string;
  exampleSentence?: string;
  exampleTranslation?: string;
}

/** Nhãn chủ đề khớp với dữ liệu seed trong `flashcard_sets.category` (DB). */
export const FLASHCARD_CATEGORY_LABELS: Record<string, string> = {
  GENERAL: "Thông dụng",
  TOEIC: "TOEIC",
  IELTS: "IELTS",
  PERSONAL: "Cá nhân",
};

/** Danh sách chủ đề cho admin chọn khi tạo/sửa bộ thẻ (không gồm PERSONAL — bộ cá nhân của học viên). */
export const FLASHCARD_ADMIN_CATEGORY_OPTIONS = ["GENERAL", "TOEIC", "IELTS"];

/** Mức độ là trường tự do; đây chỉ là gợi ý khớp với dữ liệu seed (level VARCHAR(20)). */
export const FLASHCARD_LEVEL_SUGGESTIONS = [
  "Tất cả",
  "A1-A2",
  "B1-B2",
  "B2-C1",
  "500+",
  "550+",
  "600+",
  "650+",
];

/**
 * Phân tích nội dung dán vào ô nhập hàng loạt: mỗi dòng một thẻ,
 * các cột tách bằng dấu `|` theo thứ tự
 * `term | definition | pronunciation | example_sentence | example_translation`.
 * Chỉ cần 2 cột đầu (term, definition); các cột sau bỏ trống được.
 */
export function parseBatchImportLines(raw: string): UpsertFlashcardItemPayload[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [term, definition, pronunciation, exampleSentence, exampleTranslation] =
        line.split("|").map((part) => part.trim());
      return { term, definition, pronunciation, exampleSentence, exampleTranslation };
    })
    .filter((card) => card.term && card.definition);
}
