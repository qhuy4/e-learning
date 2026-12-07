import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, IsNull, Not, Repository, SelectQueryBuilder } from 'typeorm';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { Course } from '@/modules/courses/domain/entity/course.entity';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';
import { ICourseRepository } from '@/modules/courses/domain/repository/course.repository';
import { CourseMapper } from '@/modules/courses/infrastructure/mapper/course.mapper';
import { InstructorProfileTypeOrmEntity } from '@/modules/instructors/infrastructure/entity/instructor-profile.orm.entity';

export interface FindCoursesOptions {
  page: number;
  limit: number;
  level?: number;
  keyword?: string;
  instructorId?: number;
}

@Injectable()
export class CourseRepository implements ICourseRepository {
  constructor(
    @InjectRepository(CourseOrmEntity)
    private readonly repository: Repository<CourseOrmEntity>,
    @InjectRepository(InstructorProfileTypeOrmEntity)
    private readonly instructorRepository: Repository<InstructorProfileTypeOrmEntity>,
  ) {}

  async findPublishedCourses(options: FindCoursesOptions) {
    const { page, limit, level, keyword } = options;

    const query = this.createPublishedQuery();

    if (level) {
      query.andWhere('course.level = :level', {
        level,
      });
    }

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

    query
      .orderBy('course.updatedAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    return query.getManyAndCount();
  }

  async findCourseOrmEntityPublishedById(
    id: number,
  ): Promise<CourseOrmEntity | null> {
    return this.createPublishedQuery()
      .andWhere('course.id = :id', {
        id: id.toString(),
      })
      .getOne();
  }

  async findPublishedById(id: number): Promise<Course | null> {
    const entity = await this.findCourseOrmEntityPublishedById(id);

    if (!entity) {
      return null;
    }

    return CourseMapper.toDomain(entity);
  }

  async getCourseDetail(slug: string, userId?: number): Promise<CourseOrmEntity | null> {
    const entity = await this.repository
      .createQueryBuilder('course')
      .leftJoinAndSelect('course.sections', 'section')
      .leftJoinAndSelect('section.lessons', 'lesson')
      .leftJoinAndSelect('course.instructorUser', 'instructorUser')
      .leftJoinAndSelect('instructorUser.profile', 'userProfile')
      .where('course.slug = :slug', { slug })
      // Version cũ đã lưu trữ vẫn mở cho học viên đã mua truy cập
      .andWhere(new Brackets((where) => {
        where.where('course.status IN (:...statuses)', {
          statuses: [CourseStatus.PUBLISHED, CourseStatus.ARCHIVED],
        });
        if (userId) where.orWhere(
          `course.status = :suspended AND EXISTS (
            SELECT 1 FROM enrollments e WHERE e.course_id=course.id AND e.user_id=:userId
              AND e.status IN (1,2) AND e.deleted_at IS NULL
          )`,
          { suspended: CourseStatus.SUSPENDED, userId },
        );
      }))
      .andWhere('course.deletedAt IS NULL')
      .andWhere('section.deletedAt IS NULL')
      .andWhere('section.isActive = true')
      .andWhere('lesson.deletedAt IS NULL')
      .orderBy('section.position', 'ASC')
      .addOrderBy('lesson.position', 'ASC')
      .addOrderBy('lesson.id', 'ASC')
      .getOne();

    if (entity?.instructorUser) {
      const profile = await this.instructorRepository.findOne({
        where: { userId: entity.instructorUser.id },
      });
      if (profile) {
        Object.assign(entity, { instructorProfile: profile });
      }
    }

    return entity;
  }

  async findPublishedBySlug(slug: string): Promise<Course | null> {
    const entity = await this.getCourseDetail(slug);

    if (!entity) {
      return null;
    }

    return CourseMapper.toDomain(entity);
  }

  async findById(id: number): Promise<Course | null> {
    const entity = await this.findOrmEntityById(id);

    if (!entity) {
      return null;
    }

    return CourseMapper.toDomain(entity);
  }

  async findOrmEntityForPreview(id: number): Promise<CourseOrmEntity | null> {
    const entity = await this.repository
      .createQueryBuilder('course')
      .leftJoinAndSelect(
        'course.sections',
        'section',
        'section.deletedAt IS NULL AND section.isActive = true',
      )
      .leftJoinAndSelect(
        'section.lessons',
        'lesson',
        'lesson.deletedAt IS NULL',
      )
      .leftJoinAndSelect('course.instructorUser', 'instructorUser')
      .leftJoinAndSelect('instructorUser.profile', 'userProfile')
      .where('course.id = :id', { id })
      .andWhere('course.deletedAt IS NULL')
      .orderBy('section.position', 'ASC')
      .addOrderBy('lesson.position', 'ASC')
      .addOrderBy('lesson.id', 'ASC')
      .getOne();

    if (entity?.instructorUser) {
      const profile = await this.instructorRepository.findOne({
        where: { userId: entity.instructorUser.id },
      });
      if (profile) {
        Object.assign(entity, { instructorProfile: profile });
      }
    }

    return entity;
  }

  private async findOrmEntityById(id: number): Promise<CourseOrmEntity | null> {
    return this.repository
      .createQueryBuilder('course')
      .leftJoinAndSelect(
        'course.sections',
        'section',
        'section.deletedAt IS NULL AND section.isActive = true',
      )
      .leftJoinAndSelect(
        'section.lessons',
        'lesson',
        'lesson.deletedAt IS NULL',
      )
      .where('course.id = :id', { id })
      .andWhere('course.deletedAt IS NULL')
      .orderBy('section.position', 'ASC')
      .addOrderBy('lesson.position', 'ASC')
      .addOrderBy('lesson.id', 'ASC')
      .getOne();
  }

  async findBySlug(slug: string): Promise<Course | null> {
    const entity = await this.repository.findOne({
      where: {
        slug,
      },
    });

    if (!entity) {
      return null;
    }

    return CourseMapper.toDomain(entity);
  }

  async create(course: Course): Promise<Course> {
    const entity = this.repository.create({
      instructorId: course.instructorId.toString(),
      title: course.title,
      slug: course.slug,
      description: course.description,
      thumbnail: course.thumbnail,
      level: course.level,
      cefrLevelStart: course.cefrLevelStart,
      cefrLevelEnd: course.cefrLevelEnd,
      skillCodes: course.skillCodes,
      benefits: course.benefits,
      price: course.price.toString(),
      status: course.status,
      reviewedBy: course.reviewedBy?.toString(),
      reviewedAt: course.reviewedAt,
      publishedAt: course.publishedAt,
      rejectReason: course.rejectReason,
      parentId: course.parentId?.toString(),
      version: course.version,
      createdAt: course.createdAt,
      updatedAt: course.updatedAt ?? course.createdAt,
    });

    const saved = await this.repository.save(entity);

    return CourseMapper.toDomain(saved);
  }

  async update(course: Course): Promise<Course> {
    const result = await this.repository.update(
      { id: course.id!.toString(), status: Not(CourseStatus.SUSPENDED) },
      {
        title: course.title,
        slug: course.slug,
        description: course.description,
        thumbnail: course.thumbnail,
        level: course.level,
        cefrLevelStart: course.cefrLevelStart,
        cefrLevelEnd: course.cefrLevelEnd,
        skillCodes: course.skillCodes,
        benefits: course.benefits,
        price: course.price.toString(),
        status: course.status,
        reviewedBy: course.reviewedBy?.toString() ?? null,
        reviewedAt: course.reviewedAt,
        submittedAt: course.submittedAt,
        publishedAt: course.publishedAt,
        rejectReason: course.rejectReason,
        parentId: course.parentId?.toString() ?? null,
        version: course.version,
      },
    );
    if (!result.affected) throw new ConflictException('Khóa học hiện không thể chỉnh sửa.');
    const updated = await this.findOrmEntityById(Number(course.id));
    if (!updated) throw new Error('Course not found after update');

    return CourseMapper.toDomain(updated);
  }

  async deleteUnpublishedDraft(id: number): Promise<boolean> {
    const result = await this.repository.softDelete({
      id: String(id),
      status: In([CourseStatus.DRAFT, CourseStatus.REJECTED]),
      publishedAt: IsNull(),
      deletedAt: IsNull(),
    });
    return result.affected === 1;
  }

  private createPublishedQuery(): SelectQueryBuilder<CourseOrmEntity> {
    return this.repository
      .createQueryBuilder('course')
      .where('course.status = :status', {
        status: CourseStatus.PUBLISHED,
      })
      .andWhere('course.deletedAt IS NULL');
  }

  async findUnpublishedClone(parentId: number): Promise<Course | null> {
    const entity = await this.repository
      .createQueryBuilder('course')
      .where('course.parent_id = :parentId', { parentId })
      .andWhere('course.status IN (:...editable)', {
        editable: [CourseStatus.DRAFT, CourseStatus.REJECTED, CourseStatus.PENDING_REVIEW, CourseStatus.APPROVED],
      })
      .andWhere('course.deletedAt IS NULL')
      .getOne();

    if (!entity) return null;
    return CourseMapper.toDomain(entity);
  }

  async findCoursesByInstructorId(
    instructorId: number,
    options: FindCoursesOptions & { status?: number; sortBy?: string; sortOrder?: 'asc' | 'desc' },
  ) {
    const { page, limit, level, keyword, status, sortBy, sortOrder } = options;

    const query = this.repository
      .createQueryBuilder('course')
      .where('course.instructorId = :instructorId', {
        instructorId: instructorId.toString(),
      })
      .andWhere('course.deletedAt IS NULL');

    if (level) {
      query.andWhere('course.level = :level', { level });
    }
    if (status) {
      query.andWhere('course.status = :status', { status });
    }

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

    const sortColumn =
      sortBy === 'updatedAt' ? 'course.updatedAt' :
      sortBy === 'title' ? 'course.title' : 'course.createdAt';
    const direction = sortOrder === 'asc' ? 'ASC' : 'DESC';
    query
      .orderBy(sortColumn, direction, 'NULLS LAST')
      .addOrderBy('course.id', direction)
      .skip((page - 1) * limit)
      .take(limit);

    return query.getManyAndCount();
  }

  async findAllCourses(options: FindCoursesOptions & { status?: number }) {
    const { page, limit, level, keyword, status, instructorId } = options;

    const query = this.repository
      .createQueryBuilder('course')
      .where('course.deletedAt IS NULL')
      .andWhere('course.status != :archived', {
        archived: CourseStatus.ARCHIVED,
      });

    if (instructorId) {
      query.andWhere('course.instructorId = :instructorId', { instructorId });
    }

    if (level) {
      query.andWhere('course.level = :level', { level });
    }

    if (status !== undefined) {
      query.andWhere('course.status = :status', { status });
    }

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

    query
      .orderBy('course.updatedAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    return query.getManyAndCount();
  }

  /**
   * Dành cho trang duyệt khóa học của admin.
   * Hiện TẤT CẢ version, không filter NOT EXISTS child.
   */
  async findAllCoursesForAdmin(
    options: FindCoursesOptions & { status?: number },
  ) {
    const { page, limit, level, keyword, status, instructorId } = options;

    const query = this.repository
      .createQueryBuilder('course')
      .where('course.deletedAt IS NULL');

    if (instructorId) {
      query.andWhere('course.instructorId = :instructorId', { instructorId });
    }

    if (level) {
      query.andWhere('course.level = :level', { level });
    }

    if (status !== undefined) {
      query.andWhere('course.status = :status', { status });
    }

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

    query
      .orderBy('course.updatedAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    return query.getManyAndCount();
  }
}
