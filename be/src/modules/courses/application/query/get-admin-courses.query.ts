export enum CourseRatingFilter {
  BELOW_FOUR = 'below-4',
  BELOW_THREE = 'below-3',
  BELOW_TWO = 'below-2',
  UNRATED = 'unrated',
  LOW = 'low',
}

export class GetAdminCoursesQuery {
  constructor(
    public readonly data: {
      page: number;
      limit: number;
      level?: number;
      keyword?: string;
      status?: number;
      rating?: CourseRatingFilter;
      includeContent?: boolean;
      instructorId?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {}
}
