import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, Repository } from 'typeorm';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { CourseRatingFilter } from '../../application/query/get-admin-courses.query';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';

const sortableColumns = new Map([
  ['title', 'course.title'],
  ['status', 'course.status'],
  ['level', 'course.level'],
  ['price', 'course.price'],
  ['createdAt', 'course.createdAt'],
  ['updatedAt', 'course.updatedAt'],
  ['submittedAt', 'course.submittedAt'],
  ['averageRating', 'rating_stats.average_rating'],
]);

export interface FindAdminCoursesOptions {
  page: number;
  limit: number;
  keyword?: string;
  status?: number;
  instructorId?: number;
  rating?: CourseRatingFilter;
  includeContent?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

@Injectable()
export class AdminCourseRepository {
  constructor(
    @InjectRepository(CourseOrmEntity)
    private readonly repository: Repository<CourseOrmEntity>,
  ) {}

  private withRatings() {
    return this.repository
      .createQueryBuilder('course')
      .leftJoin(
        (qb) =>
          qb
            .from('reviews', 'r')
            .select('r.course_id', 'course_id')
            .addSelect('AVG(r.rating)', 'average_rating')
            .addSelect('COUNT(*)::int', 'review_count')
            .where(
              'r.deleted_at IS NULL AND (r.status = 1 OR r.status IS NULL) AND r.rating BETWEEN 1 AND 5',
            )
            .groupBy('r.course_id'),
        'rating_stats',
        'rating_stats.course_id = course.id',
      );
  }

  async findAll(options: FindAdminCoursesOptions) {
    const {
      page,
      limit,
      keyword,
      status,
      instructorId,
      rating,
      sortBy,
      sortOrder,
      includeContent,
    } = options;
    const query = this.withRatings();
    if (keyword) {
      query.andWhere(
        new Brackets((qb) => {
          qb.where('course.title ILIKE :keyword', {
            keyword: '%' + keyword + '%',
          }).orWhere('course.description ILIKE :keyword');
        }),
      );
    }
    if (status !== undefined) {
      query.andWhere('course.status = :status', { status });
    } else {
      query.andWhere('course.status NOT IN (0, :draft)', {
        draft: CourseStatus.DRAFT,
      });
    }
    if (instructorId)
      query.andWhere('course.instructorId = :instructorId', { instructorId });

    const lowRating =
      'rating_stats.average_rating < 4 AND rating_stats.review_count >= 5';
    const ceilings = {
      [CourseRatingFilter.BELOW_FOUR]: 4,
      [CourseRatingFilter.BELOW_THREE]: 3,
      [CourseRatingFilter.BELOW_TWO]: 2,
    };
    if (rating === CourseRatingFilter.UNRATED) {
      query.andWhere('rating_stats.course_id IS NULL');
    } else if (rating === CourseRatingFilter.LOW) {
      query.andWhere(lowRating);
    } else if (rating && Object.hasOwn(ceilings, rating)) {
      query.andWhere('rating_stats.average_rating < :ceiling', {
        ceiling: ceilings[rating],
      });
    }

    const counts = this.withRatings()
      .select(
        'COUNT(*) FILTER (WHERE course.status = :published)::int',
        'published',
      )
      .addSelect('COUNT(*) FILTER (WHERE ' + lowRating + ')::int', 'lowRated')
      .addSelect(
        'COUNT(*) FILTER (WHERE course.status = :suspended)::int',
        'suspended',
      )
      .andWhere('course.status NOT IN (0, :draft)')
      .setParameters({
        published: CourseStatus.PUBLISHED,
        suspended: CourseStatus.SUSPENDED,
        draft: CourseStatus.DRAFT,
      });
    if (instructorId)
      counts.andWhere('course.instructorId = :instructorId', { instructorId });

    const defaultSort =
      Number(status) === CourseStatus.PENDING_REVIEW
        ? 'course.submittedAt'
        : 'course.createdAt';
    const sortKey = sortableColumns.get(sortBy ?? '') ?? defaultSort;
    const direction = sortOrder?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const totalQuery = query.clone().getCount();
    const [result, total, stats] = await Promise.all([
      query
        .addSelect('rating_stats.average_rating', 'averageRating')
        .addSelect('COALESCE(rating_stats.review_count, 0)', 'reviewCount')
        .addSelect(
          `(SELECT COUNT(DISTINCT e.user_id)::int FROM enrollments e
          WHERE e.course_id = course.id AND e.deleted_at IS NULL AND e.status IN (1, 2))`,
          'studentCount',
        )
        .orderBy(sortKey, direction, 'NULLS LAST')
        .addOrderBy('course.id', direction)
        .offset((page - 1) * limit)
        .limit(limit)
        .getRawAndEntities<{
          averageRating: string | null;
          reviewCount: number;
          studentCount: number;
        }>(),
      totalQuery,
      counts.getRawOne<{
        published: number;
        lowRated: number;
        suspended: number;
      }>(),
    ]);

    const courseContent =
      includeContent && result.entities.length
        ? await this.repository.find({
            where: { id: In(result.entities.map(({ id }) => id)) },
            relations: { sections: { lessons: true } },
          })
        : [];
    const contentByCourseId = new Map(
      courseContent.map(({ id, sections }) => [id, sections]),
    );
    return {
      data: result.entities.map((course, index) => ({
        ...course,
        ...(includeContent
          ? { sections: contentByCourseId.get(course.id) ?? [] }
          : {}),
        averageRating:
          result.raw[index].averageRating === null
            ? null
            : Number(result.raw[index].averageRating),
        reviewCount: Number(result.raw[index].reviewCount),
        studentCount: Number(result.raw[index].studentCount),
      })),
      stats,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findById(id: string) {
    return this.repository.findOne({
      where: { id },
      relations: { sections: { lessons: true } },
    });
  }

  async review(
    id: string,
    status: number,
    expected: number,
    rejectReason?: string,
  ) {
    const result = await this.repository.update(
      { id, status: expected },
      {
        status,
        rejectReason: rejectReason ?? null,
        reviewedAt: new Date(),
      },
    );
    if (!result.affected)
      throw new ConflictException(
        'Trạng thái khóa học đã thay đổi. Vui lòng tải lại.',
      );
    return this.repository.findOne({
      where: { id },
      relations: { sections: { lessons: true } },
    });
  }
}
