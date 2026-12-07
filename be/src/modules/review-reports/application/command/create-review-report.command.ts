export class CreateReviewReportCommand {
  constructor(
    public readonly data: {
      reviewId: number;
      reporterId: number;
      reason: string;
    },
  ) {}
}
