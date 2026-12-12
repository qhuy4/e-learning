import { ObjectiveQuestionCard, type ObjectiveQuestionCardProps } from "./ObjectiveQuestionCard";

export function ReadingQuestionCard(props: ObjectiveQuestionCardProps & { onJumpToParagraph?: (label: string) => void }) {
  return <ObjectiveQuestionCard {...props} mode="reading" />;
}
