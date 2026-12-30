export class GetPaymentsQuery {
  constructor(
    public readonly data: {
      page: number;
      limit: number;
      orderId?: number;
      keyword?: string;
      status?: number;
      sortBy?: string;
      gateway?: string;
      sortOrder?: string;
    },
  ) {}
}
