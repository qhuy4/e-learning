import { BadRequestException } from '@nestjs/common';

export function validateQuizPassingScore(
  passingScore: number,
  questions: readonly { points: number }[],
): void {
  const totalPoints = questions.reduce((sum, question) => sum + question.points, 0);
  if (!Number.isInteger(passingScore) || passingScore < 0 || passingScore > totalPoints) {
    throw new BadRequestException(`Điểm đạt phải là số nguyên từ 0 đến ${totalPoints}.`);
  }
}
