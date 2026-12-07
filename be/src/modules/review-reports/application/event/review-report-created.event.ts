export class ReviewReportCreatedEvent {
  constructor(
    public readonly reportId: number,
    public readonly reviewId: number,
    public readonly reporterId: number,
    public readonly reviewAuthorId: number,
    public readonly courseTitle: string | null,
  ) {}
}
