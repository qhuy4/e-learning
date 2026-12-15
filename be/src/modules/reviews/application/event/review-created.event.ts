export class ReviewCreatedEvent {
  constructor(
    public readonly reviewId: number,
    public readonly courseId: number,
    public readonly courseTitle: string | null,
    public readonly instructorId: number,
    public readonly reviewerId: number,
    public readonly reviewerName: string,
    public readonly rating: number,
    public readonly comment: string | null,
  ) {}
}
