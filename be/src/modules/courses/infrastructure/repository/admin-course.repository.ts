import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';

const sortableColumns = new Map([
  ['title', 'course.title'],
  ['status', 'course.status'],
  ['level', 'course.level'],
  ['price', 'course.price'],
  ['createdAt', 'course.createdAt'],
  ['updatedAt', 'course.updatedAt'],
  ['submittedAt', 'course.submittedAt'],
]);

export interface FindAdminCoursesOptions {
  page: number;
  limit: number;
  keyword?: string;
  status?: number;
  instructorId?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

@Injectable()
export class AdminCourseRepository {
  constructor(
    @InjectRepository(CourseOrmEntity)
    private readonly repository: Repository<CourseOrmEntity>,
    @InjectRepository(UserOrmEntity)
    private readonly userRepository: Repository<UserOrmEntity>,
  ) {}

  async findAll(options: FindAdminCoursesOptions) {
    const { page, limit, keyword, status, instructorId, sortBy, sortOrder } = options;

    const query = this.repository
      .createQueryBuilder('course')
      .leftJoinAndSelect('course.sections', 'section')
      .leftJoinAndSelect('section.lessons', 'lesson');

    if (keyword) {
      query.andWhere(
        new Brackets((qb) => {
          qb.where('course.title ILIKE :keyword', {
            keyword: `%${keyword}%`,
          }).orWhere('course.description ILIKE :keyword', {
            keyword: `%${keyword}%`,
          });
        }),
      );
    }

    if (status !== undefined) {
      query.andWhere('course.status = :status', { status });
    } else {
      query.andWhere('course.status != :draftStatus', { draftStatus: 0 });
      query.andWhere('course.status != :draftStatus1', { draftStatus1: 1 });
    }

    if (instructorId) {
      query.andWhere('course.instructorId = :instructorId', { instructorId });
    }

    const defaultSort = Number(status) === CourseStatus.PENDING_REVIEW
      ? 'course.submittedAt'
      : 'course.createdAt';
    const sortKey = sortableColumns.get(sortBy ?? '') ?? defaultSort;
    const sortDirection: 'ASC' | 'DESC' = sortOrder?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    query
      .orderBy(sortKey, sortDirection, 'NULLS LAST')
      .addOrderBy('course.id', sortDirection)
      .skip((page - 1) * limit)
      .take(limit);

    const [entities, total] = await query.getManyAndCount();

    return {
      data: entities,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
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
