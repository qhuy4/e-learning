export class CourseSuspendedEvent {
  constructor(
    readonly courseId: string,
    readonly instructorId: number,
    readonly courseTitle: string,
    readonly reason: string,
  ) {}
}
