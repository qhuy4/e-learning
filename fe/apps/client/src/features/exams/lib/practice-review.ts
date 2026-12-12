import { examService } from "../services/exam.service";

export async function loadSubmittedAnswers(examId: number) {
  const attempts = await examService.getAttempts(examId);
  const submitted = attempts.find((attempt) => attempt.status === "SUBMITTED");
  return submitted ? examService.getAnswers(submitted.id) : null;
}

export function clearReviewParam(searchParams: URLSearchParams) {
  const params = new URLSearchParams(searchParams);
  params.delete("review");
  return params.size ? "?" + params.toString() : "";
}
