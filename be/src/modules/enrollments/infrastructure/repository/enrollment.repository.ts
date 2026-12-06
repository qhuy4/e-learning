import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, In, Brackets, Repository } from 'typeorm';
import { EnrollmentOrmEntity } from '@/modules/enrollments/infrastructure/entity/enrollment.orm-entity';
import { IEnrollmentRepository } from '@/modules/enrollments/domain/repository/enrollment.repository';
import { EnrollmentMapper } from '@/modules/enrollments/infrastructure/mapper/enrollment.mapper';
import { Enrollment } from '@/modules/enrollments/domain/entity/enrollment.entity';
import { LessonProgressRow } from '@/modules/enrollments/domain/repository/enrollment.repository';

@Injectable()
export class EnrollmentRepository implements IEnrollmentRepository {
  constructor(
    @InjectRepository(EnrollmentOrmEntity)
    private readonly repository: Repository<EnrollmentOrmEntity>,
  ) {}

  async findAll(options: {
    page: number;
    limit: number;
    keyword?: string;
    status?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const { page, limit, keyword, status, sortBy, sortOrder } = options;

    const query = this.repository
      .createQueryBuilder('enrollment')
      .leftJoinAndSelect('enrollment.user', 'user')
      .leftJoinAndSelect('enrollment.course', 'course');

    if (keyword) {
      query.andWhere(
        new Brackets((qb) => {
          qb.where('user.name ILIKE :keyword', { keyword: `%${keyword}%` })
            .orWhere('user.email ILIKE :keyword', { keyword: `%${keyword}%` })
            .orWhere('course.title ILIKE :keyword', { keyword: `%${keyword}%` });
        }),
      );
    }

    if (status !== undefined) {
      query.andWhere('enrollment.status = :status', { status });
    }

    const sortableColumns: Record<string, string> = {
      progress: 'enrollment.progress',
      status: 'enrollment.status',
      enrolledAt: 'enrollment.enrolled_at',
      createdAt: 'enrollment.created_at',
    };

    const sortKey = sortBy && sortableColumns[sortBy] ? sortableColumns[sortBy] : 'enrollment.created_at';
    const sortDirection: 'ASC' | 'DESC' = sortOrder?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    query
      .orderBy(sortKey, sortDirection)
      .skip((page - 1) * limit)
      .take(limit);

    const [entities, total] = await query.getManyAndCount();

    const data = entities.map((entity) => EnrollmentMapper.toDomain(entity));

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findAllByInstructorId(options: {
    instructorId: number;
    page: number;
    limit: number;
    keyword?: string;
    status?: number;
    courseId?: number;
  }) {
    const { instructorId, page, limit, keyword, status, courseId } = options;

    const query = this.repository
      .createQueryBuilder('enrollment')
      .leftJoinAndSelect('enrollment.user', 'user')
      .leftJoinAndSelect('enrollment.course', 'course')
      .where('course.instructorId = :instructorId', { instructorId });

    if (keyword) {
      query.andWhere(
        new Brackets((qb) => {
          qb.where('user.name ILIKE :keyword', { keyword: `%${keyword}%` })
            .orWhere('user.email ILIKE :keyword', { keyword: `%${keyword}%` });
        }),
      );
    }

    if (status !== undefined) {
      query.andWhere('enrollment.status = :status', { status });
    }

    if (courseId !== undefined) {
      query.andWhere('course.id = :courseId', { courseId });
    }

    query
      .orderBy('enrollment.created_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [entities, total] = await query.getManyAndCount();

    const data = entities.map((entity) => EnrollmentMapper.toDomain(entity));

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findById(id: number) {
    const entity = await this.repository.findOne({
      where: { id: id.toString() },
      relations: { user: true, course: true },
    });

    if (!entity) return null;

    return EnrollmentMapper.toDomain(entity);
  }

  async findByUserAndCourse(userId: number, courseId: number): Promise<Enrollment | null> {
    const entity = await this.repository.findOne({
      where: {
        userId: userId.toString(),
        courseId: courseId.toString(),
      },
      relations: { user: true, course: true },
    });

    if (!entity) return null;

    return EnrollmentMapper.toDomain(entity);
  }

  async findByUser(
    userId: number,
    options?: {
      page?: number;
      limit?: number;
      keyword?: string;
      status?: number;
      completion?: 'in-progress' | 'completed';
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ) {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 10;
    const { keyword, status, completion, sortBy, sortOrder } = options || {};

    const query = this.repository
      .createQueryBuilder('enrollment')
      .leftJoinAndSelect('enrollment.course', 'course')
      .leftJoinAndSelect('course.instructorUser', 'instructorUser')
      .where('enrollment.userId = :userId', { userId: userId.toString() });

    if (keyword) {
      query.andWhere('course.title ILIKE :keyword', { keyword: `%${keyword}%` });
    }

    if (status !== undefined) {
      query.andWhere('enrollment.status = :status', { status });
    }

    if (completion === 'completed') {
      query.andWhere('enrollment.progress >= 100');
    } else if (completion === 'in-progress') {
      query.andWhere('enrollment.progress < 100');
    }

    const sortableColumns: Record<string, string> = {
      progress: 'enrollment.progress',
      enrolledAt: 'enrollment.enrolledAt',
      title: 'course.title',
    };

    const sortKey = (sortBy && sortableColumns[sortBy]) || sortableColumns.enrolledAt;
    const sortDirection: 'ASC' | 'DESC' = sortOrder?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    query
      .orderBy(sortKey, sortDirection)
      .addOrderBy('enrollment.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [entities, total] = await query.getManyAndCount();

    return {
      data: entities.map((entity) => EnrollmentMapper.toDomain(entity)),
      total,
    };
  }

  async create(enrollment: Enrollment): Promise<Enrollment> {
    const entity = this.repository.create({
      userId: String(enrollment.userId),
      courseId: String(enrollment.courseId),
      status: enrollment.status ?? 1,
      progress: enrollment.progress ?? 0,
      pricePaid: enrollment.pricePaid ? String(enrollment.pricePaid) : null,
      currency: enrollment.currency ?? 'VND',
      enrolledAt: enrollment.enrolledAt ?? new Date(),
    });

    const saved = await this.repository.save(entity);
    const entities: EnrollmentOrmEntity[] = Array.isArray(saved)
      ? saved
      : [saved];
    return EnrollmentMapper.toDomain(entities[0]);
  }

  async existsActiveByUserAndCourse(userId: number, courseId: number): Promise<boolean> {
    const count = await this.repository.count({
      where: {
        userId: userId.toString(),
        courseId: courseId.toString(),
        status: In([1, 2]),
        deletedAt: IsNull(),
      },
    });
    return count > 0;
  }

  async existsActiveByUserAndCourseSlug(userId: number, courseSlug: string): Promise<boolean> {
    const count = await this.repository
      .createQueryBuilder('enrollment')
      .innerJoin('enrollment.course', 'course')
      .where('enrollment.userId = :userId', { userId: userId.toString() })
      .andWhere('enrollment.status IN (1, 2)')
      .andWhere('enrollment.deletedAt IS NULL')
      .andWhere('course.slug = :courseSlug', { courseSlug })
      .getCount();

    return count > 0;
  }

  async isCourseOwnedByInstructor(courseId: number, instructorId: number): Promise<boolean> {
    const count = await this.repository
      .createQueryBuilder('enrollment')
      .innerJoin('enrollment.course', 'course')
      .where('course.id = :courseId', { courseId: courseId.toString() })
      .andWhere('course.instructorId = :instructorId', { instructorId: instructorId.toString() })
      .getCount();

    return count > 0;
  }

  async query(sql: string, params?: unknown[]): Promise<LessonProgressRow[]> {
    return this.repository.query(sql, params);
  }
}
