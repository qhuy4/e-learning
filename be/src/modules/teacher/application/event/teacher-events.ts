export class TeacherApplicationSubmittedEvent {
  constructor(
    public readonly profileId: number,
    public readonly userId: number,
    public readonly applicantName: string,
  ) {}
}

export class TeacherReviewedEvent {
  constructor(
    public readonly profileId: number,
    public readonly userId: number,
    public readonly approved: boolean,
    public readonly reason: string | null,
  ) {}
}
