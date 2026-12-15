import { Inject, Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Brackets } from 'typeorm';

import { GetCatalogCoursesQuery } from '@/modules/courses/application/query/get-catalog-courses.query';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { ReviewOrmEntity } from '@/modules/reviews/infrastructure/entity/review.orm-entity';
import { CatalogCourseDto } from '@/modules/courses/presentation/dto/catalog-course.dto';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';
import {
  FILE_STORAGE,
  FileStorage,
} from '@/common/storage/domain/interface/file-storage.interface';

const skillTerms = new Map([
  ['nghe', 'listening'],
  ['listening', 'listening'],
  ['đọc', 'reading'],
  ['reading', 'reading'],
  ['viết', 'writing'],
  ['writing', 'writing'],
  ['nói', 'speaking'],
  ['speaking', 'speaking'],
  ['ielts', 'ielts'],
  ['toeic', 'toeic'],
]);

@Injectable()
@QueryHandler(GetCatalogCoursesQuery)
export class GetCatalogCoursesHandler implements IQueryHandler<GetCatalogCoursesQuery> {
  constructor(
    @InjectRepository(CourseOrmEntity)
    private readonly courseRepo: Repository<CourseOrmEntity>,
    @InjectRepository(ReviewOrmEntity)
    private readonly reviewRepo: Repository<ReviewOrmEntity>,
    @Inject(FILE_STORAGE)
    private readonly storage: FileStorage,
  ) {}

  async execute(query: GetCatalogCoursesQuery) {
    const {
      page,
      limit,
      keyword,
      levels,
      price,
      minPrice,
      maxPrice,
      minRating,
      sort,
      skill,
    } = query;

    const qb = this.courseRepo
      .createQueryBuilder('course')
      .leftJoinAndSelect('course.instructorUser', 'instructorUser')
      .leftJoinAndSelect('instructorUser.profile', 'instructorProfile')
      .where('course.status = :status', { status: CourseStatus.PUBLISHED })
      .andWhere('course.deletedAt IS NULL');

    if (keyword?.trim()) {
      const term = keyword.trim();
      const keywordSkill = skillTerms.get(term.toLowerCase());
      qb.andWhere(
        new Brackets((q) => {
          q.where('course.title ILIKE :kw', { kw: `%${term}%` }).orWhere(
            'course.description ILIKE :kw',
          );
          if (keywordSkill) {
            q.orWhere('jsonb_exists(course.skillCodes, :keywordSkill)', {
              keywordSkill,
            });
          }
        }),
      );
    }

    if (skill) {
      qb.andWhere('jsonb_exists(course.skillCodes, :skill)', { skill });
    }

    if (levels && levels.length > 0) {
      qb.andWhere('course.level IN (:...levels)', { levels });
    }

    if (price === 'free') {
      qb.andWhere('course.price = 0');
    } else if (price === 'paid') {
      qb.andWhere('course.price > 0');
    }

    if (minPrice !== undefined) {
      qb.andWhere('course.price >= :minPrice', { minPrice });
    }

    if (maxPrice !== undefined) {
      qb.andWhere('course.price <= :maxPrice', { maxPrice });
    }

    if (minRating && minRating > 0) {
      const ratingSubQb = this.reviewRepo
        .createQueryBuilder('r')
        .select('AVG(r.rating)', 'avg')
        .where('r.course_id = course.id')
        .andWhere('r.deletedAt IS NULL')
        .andWhere('(r.status = 1 OR r.status IS NULL)');
      qb.andWhere(`(${ratingSubQb.getQuery()}) >= :minRating`, { minRating });
      qb.setParameters({ minRating });
    }

    if (sort === 'newest') {
      qb.orderBy('course.createdAt', 'DESC');
    } else if (sort === 'price-asc') {
      qb.orderBy('course.price', 'ASC');
    } else if (sort === 'price-desc') {
      qb.orderBy('course.price', 'DESC');
    } else {
      qb.orderBy('course.updatedAt', 'DESC');
    }

    const [courses, total] = await qb
      .addOrderBy('course.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const stats = courses.length
      ? await this.reviewRepo
          .createQueryBuilder('r')
          .select('AVG(r.rating)', 'avg')
          .addSelect('COUNT(r.id)', 'count')
          .addSelect('r.courseId', 'courseId')
          .where('r.courseId IN (:...courseIds)', {
            courseIds: courses.map(({ id }) => id),
          })
          .andWhere('r.deletedAt IS NULL')
          .andWhere('(r.status = 1 OR r.status IS NULL)')
          .groupBy('r.courseId')
          .getRawMany<{ courseId: string; avg: string; count: string }>()
      : [];
    const statsByCourse = new Map(
      stats.map((row) => [String(row.courseId), row]),
    );

    const data = await Promise.all(
      courses.map((entity) => {
        const reviewStats = statsByCourse.get(String(entity.id));
        return CatalogCourseDto.fromEntity(
          entity,
          this.storage,
          Number(reviewStats?.avg) || 0,
          Number(reviewStats?.count) || 0,
        );
      }),
    );

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        ...(skill ? { skill } : {}),
      },
    };
  }
}
