export class CreateOrderCommand {
  constructor(
    public readonly data: {
      userId: number;
      idempotencyKey?: string;
      couponId?: number;
      items: {
        courseId: number;
      }[];
    },
  ) {}
}
