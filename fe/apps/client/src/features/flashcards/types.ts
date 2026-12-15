export type Rating = "AGAIN" | "HARD" | "GOOD" | "EASY";

export interface Flashcard {
  id: number;
  term: string;
  definition: string;
  pronunciation?: string | null;
  exampleSentence?: string | null;
  exampleTranslation?: string | null;
  position?: number;
  setTitle?: string;
  isReview?: boolean;
  isLearned?: boolean;
  lastRating?: Rating | null;
  repetitions?: number;
  intervalDays?: number;
}

export interface FlashcardSet {
  id: number;
  code: string;
  title: string;
  description?: string | null;
  level?: string | null;
  category: "TOEIC" | "IELTS" | "GENERAL" | "PERSONAL" | string;
  isSystem: boolean;
  userId?: number | null;
  cardCount: number;
  learnedCount: number;
}

export interface TodayResponse {
  cards: Flashcard[];
  summary: {
    dueCount: number;
    learnedCount: number;
    activeDays: number;
    personalSetsCount?: number;
    isCram?: boolean;
    totalCards?: number;
  };
  requiresLogin?: boolean;
}

export type StudyMode = "FLIP" | "QUIZ" | "TYPING";
