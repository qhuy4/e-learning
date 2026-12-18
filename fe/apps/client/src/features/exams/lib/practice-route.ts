export function practiceRoute(route: string, examId: number | null, review: boolean) {
  let target = route;
  if (examId !== null) target += (target.includes("?") ? "&" : "?") + "examId=" + examId;
  if (review) target += (target.includes("?") ? "&" : "?") + "review=1";
  return target;
}

export function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}
