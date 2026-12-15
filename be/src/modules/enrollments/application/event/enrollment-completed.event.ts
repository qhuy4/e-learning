export class EnrollmentCompletedEvent {
  constructor(
    public readonly userId: number,
    public readonly courseId: number,
    public readonly courseTitle: string | null,
    public readonly instructorId: number | null,
  ) {}
}
