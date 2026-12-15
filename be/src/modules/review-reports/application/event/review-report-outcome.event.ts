export class ReviewReportResolvedEvent {
  constructor(
    public readonly reportId: number,
    public readonly reporterId: number,
    public readonly reviewId: number,
  ) {}
}

export class ReviewReportDismissedEvent {
  constructor(
    public readonly reportId: number,
    public readonly reporterId: number,
    public readonly reviewId: number,
  ) {}
}
