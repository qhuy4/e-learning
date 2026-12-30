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
 * Tách payload khỏi envelope `{ success, data, meta }` mà backend bọc
 * (GlobalResponseInterceptor). API lỗi 4xx/5xx đã được axios throw nên
 * chỉ cần unwrap khi request thành công.
 */
export function unwrapPayload<T>(payload: unknown): T | undefined {
  if (payload && typeof payload === "object" && "data" in payload) {
    const data = (payload as { data?: T }).data;
    return data === undefined ? (payload as T) : data;
  }
  return payload as T;
}

/** Unwrap + đảm bảo là mảng (phòng khi backend trả shape khác). */
export function unwrapArray<T>(payload: unknown): T[] {
  const data = unwrapPayload<T[]>(payload);
  return Array.isArray(data) ? data : [];
}

/** Lấy thông báo lỗi dạng chuỗi từ error của axios/AppException. */
export function getErrorMessage(err: unknown, fallback = "Có lỗi xảy ra"): string {
  if (err && typeof err === "object") {
    const e = err as {
      response?: { data?: { message?: string } };
      message?: string;
    };
    return e.response?.data?.message || e.message || fallback;
  }
  return fallback;
}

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
