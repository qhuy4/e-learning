export class CourseRejectedEvent {
  constructor(
    public readonly courseId: number,
    public readonly courseTitle: string,
    public readonly instructorId: number,
    public readonly reviewerId: number,
    public readonly reason: string | null,
  ) {}
}
