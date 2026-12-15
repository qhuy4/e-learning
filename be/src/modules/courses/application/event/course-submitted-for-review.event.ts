export class CourseSubmittedForReviewEvent {
  constructor(
    public readonly courseId: number,
    public readonly courseTitle: string,
    public readonly instructorId: number,
  ) {}
}
