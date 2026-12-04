export class GetMyEnrollmentsQuery {
  constructor(
    public readonly data: {
      userId: number;
      page: number;
      limit: number;
      keyword?: string;
      status?: number;
      completion?: 'in-progress' | 'completed';
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {}
}
