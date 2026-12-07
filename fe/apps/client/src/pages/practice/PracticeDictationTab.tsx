import { useNavigate } from "react-router";
import { DictationPracticeSection } from "@/features/dictations/DictationPracticeSection";

/** Adapter cho tab Nghe chép trong trang Luyện tập (route-based). */
export function PracticeDictationTab() {
  const navigate = useNavigate();

  return (
    <DictationPracticeSection onSwitchToFlashcards={() => navigate("/practice/flashcards")} />
  );
}
