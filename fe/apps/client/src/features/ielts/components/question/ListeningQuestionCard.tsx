import { ObjectiveQuestionCard, type ObjectiveQuestionCardProps } from "./ObjectiveQuestionCard";

export function ListeningQuestionCard(props: ObjectiveQuestionCardProps) {
  return <ObjectiveQuestionCard {...props} mode="listening" />;
}
