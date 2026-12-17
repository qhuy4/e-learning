export class GetAdminRevenueSplitsQuery {
  constructor(
    public readonly data: {
      page: number;
      limit: number;
      instructorId?: number;
      courseId?: number;
      keyword?: string;
      payoutStatus?: string;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {}
}
