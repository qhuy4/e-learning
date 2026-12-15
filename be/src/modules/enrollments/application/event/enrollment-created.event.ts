export class EnrollmentCreatedEvent {
  constructor(
    public readonly userId: number,
    public readonly courseId: number,
    public readonly courseTitle: string | null,
  ) {}
}
