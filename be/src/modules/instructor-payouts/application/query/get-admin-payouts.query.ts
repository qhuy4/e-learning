export class GetAdminPayoutsQuery {
  constructor(
    public readonly data: {
      page: number;
      limit: number;
      instructorId?: number;
      keyword?: string;
      status?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {}
}
