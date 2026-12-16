import { DataSource } from 'typeorm';
import { deleteUnusedCourseAsset } from '@/common/storage/application/delete-unused-course-asset';
import {
  ConflictException,
  BadRequestException,
  ForbiddenException,
  HttpStatus,
  Inject,
  Logger,
} from '@nestjs/common';
import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import slugify from 'slugify';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { UpdateCourseCommand } from '@/modules/courses/application/command/update-course.command';
import {
  COURSE_REPOSITORY,
  ICourseRepository,
} from '@/modules/courses/domain/repository/course.repository';
import {
  FILE_STORAGE,
  FileStorage,
} from '@/common/storage/domain/interface/file-storage.interface';
import { AdminCourseDtoMapper } from '@/modules/courses/presentation/mappers/admin-course-dto.mapper';
import { assertCourseContentEditable, lockCourseContent } from '../course-content-policy';
import { CategoryOrmEntity } from '@/modules/categories/infrastructure/entity/category.orm-entity';
import { CategoryCourseOrmEntity } from '@/modules/categories/infrastructure/entity/category-course.orm-entity';
import { InstructorProfileTypeOrmEntity } from '@/modules/instructors/infrastructure/entity/instructor-profile.orm.entity';
import { ApprovalStatus } from '@/modules/instructors/domain/enum/instructor-profile.status';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import { CourseSubmittedForReviewEvent } from '@/modules/courses/application/event/course-submitted-for-review.event';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';
import { cefrIndex } from '@/modules/student-assessment/domain/cefr';
import { assertCoursePrice } from '@/common/pricing/vnd-pricing';

const PENDING_REVIEW_STATUS = CourseStatus.PENDING_REVIEW;

@CommandHandler(UpdateCourseCommand)
export class UpdateCourseHandler implements ICommandHandler<UpdateCourseCommand> {
  private readonly logger = new Logger(UpdateCourseHandler.name);

  constructor(
    private readonly db: DataSource,
    @Inject(COURSE_REPOSITORY)
    private readonly courseRepository: ICourseRepository,

    @Inject(FILE_STORAGE)
    private readonly storage: FileStorage,

    @InjectRepository(CategoryOrmEntity)
    private readonly categoryRepo: Repository<CategoryOrmEntity>,

    @InjectRepository(CategoryCourseOrmEntity)
    private readonly categoryCourseRepo: Repository<CategoryCourseOrmEntity>,
    @InjectRepository(InstructorProfileTypeOrmEntity)
    private readonly profileRepo: Repository<InstructorProfileTypeOrmEntity>,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: UpdateCourseCommand) {
    const course = await this.courseRepository.findById(command.id);

    if (!course) {
      throw new AppException(ErrorCode.COURSE_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    assertCourseContentEditable(course);
    if (command.data.parentId !== undefined && command.data.parentId !== course.parentId) {
      throw new ConflictException('Không thể đổi phiên bản gốc của khóa học.');
    }

    const cefrStart = command.data.cefrLevelStart ?? course.cefrLevelStart;
    const cefrEnd = command.data.cefrLevelEnd ?? course.cefrLevelEnd;
    if (cefrStart && cefrEnd && cefrIndex(cefrStart) > cefrIndex(cefrEnd)) {
      throw new BadRequestException(
        'CEFR đầu vào không được cao hơn CEFR đầu ra.',
      );
    }

    const newStatus =
      command.data.status != null ? Number(command.data.status) : undefined;
    const previousStatus = Number(course.status);
    const submittedForReview =
      newStatus === PENDING_REVIEW_STATUS &&
      previousStatus !== PENDING_REVIEW_STATUS;
    if (command.data.price != null || submittedForReview) {
      assertCoursePrice(command.data.price ?? course.price);
    }
    const owner =
      newStatus !== undefined
        ? await this.userRepo.findOne({
            where: { id: Number(course.instructorId) },
          })
        : null;

    if (
      newStatus !== undefined &&
      ![1, PENDING_REVIEW_STATUS].includes(newStatus)
    ) {
      throw new ForbiddenException(
        'Chỉ có thể lưu bản nháp hoặc gửi khóa học xét duyệt qua thao tác chỉnh sửa.',
      );
    }

    if (
      newStatus != null &&
      !isNaN(newStatus) &&
      newStatus === PENDING_REVIEW_STATUS
    ) {
      const skillCodes = command.data.skillCodes ?? course.skillCodes;
      if (!cefrStart || !cefrEnd || skillCodes.length === 0) {
        throw new BadRequestException(
          'Cần khai báo CEFR đầu vào, đầu ra và ít nhất một kỹ năng trọng tâm trước khi gửi duyệt.',
        );
      }
      const profile = await this.profileRepo.findOne({
        where: { userId: course.instructorId },
      });
      if (
        owner?.role !== UserRole.ADMIN &&
        profile?.approvalStatus !== ApprovalStatus.APPROVED
      ) {
        throw new ForbiddenException(
          'Hồ sơ giảng viên cần được duyệt trước khi gửi khóa học xét duyệt.',
        );
      }
    }

    const slug =
      command.data.title && command.data.title !== course.title
        ? slugify(command.data.title, { lower: true, strict: true, trim: true })
        : undefined;

    let thumbnail = course.thumbnail;
    let oldThumbnail: string | null = null;

    if (command.data.thumbnailFile) {
      const extension = extname(
        command.data.thumbnailFile.originalname,
      ).toLowerCase();
      thumbnail = ['courses', 'thumbnails', `${randomUUID()}${extension}`].join(
        '/',
      );

      await this.storage.upload({
        key: thumbnail,
        body: command.data.thumbnailFile.buffer,
        contentType: command.data.thumbnailFile.mimetype,
        contentLength: command.data.thumbnailFile.size,
      });

      if (course.thumbnail && !course.thumbnail.startsWith('http')) {
        oldThumbnail = course.thumbnail;
      }
    }
    try {
      course.update({
        title: command.data.title,
        description: command.data.description,
        thumbnail,
        level: command.data.level,
        cefrLevelStart: command.data.cefrLevelStart,
        cefrLevelEnd: command.data.cefrLevelEnd,
        skillCodes: command.data.skillCodes,
        benefits: command.data.benefits,
        price: command.data.price,
        status: command.data.status,
        parentId: command.data.parentId,
        slug,
      });

      this.logger.debug(
        `Saving course id=${course.id}, slug=${course.slug}, status=${course.status}`,
      );
      const updatedCourse = await this.db.transaction(async (manager) => {
        await lockCourseContent(manager, { courseId: command.id });
        if (submittedForReview) {
          const [sectionCount] = await manager.query(
            'SELECT COUNT(*)::int AS total FROM sections WHERE course_id = $1 AND deleted_at IS NULL',
            [command.id],
          );
          if (!sectionCount.total) {
            throw new AppException(ErrorCode.COURSE_NO_SECTIONS, HttpStatus.BAD_REQUEST);
          }
          const [emptySection] = await manager.query(
            'SELECT s.id FROM sections s WHERE s.course_id = $1 AND s.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM lessons l WHERE l.section_id = s.id AND l.deleted_at IS NULL) LIMIT 1',
            [command.id],
          );
          if (emptySection) {
            throw new AppException(ErrorCode.COURSE_NO_LESSONS, HttpStatus.BAD_REQUEST);
          }
        }

        const updatedCourse = await this.courseRepository.update(course, previousStatus, manager);
        if (command.data.categories !== undefined) {
          const courseIdStr = command.id.toString();
          await manager.getRepository(CategoryCourseOrmEntity)
            .createQueryBuilder()
            .delete()
            .from(CategoryCourseOrmEntity)
            .where('course_id = :courseId', { courseId: courseIdStr })
            .execute();
          if (command.data.categories.length > 0) {
            const categories = await manager.getRepository(CategoryOrmEntity).find({
              where: { name: In(command.data.categories) },
            });
            if (categories.length > 0) {
              const pivots = categories.map((cat) => ({
                courseId: courseIdStr,
                categoryId: cat.id,
              }));
              await manager.getRepository(CategoryCourseOrmEntity)
                .createQueryBuilder()
                .insert()
                .into(CategoryCourseOrmEntity)
                .values(pivots)
                .orIgnore()
                .execute();
            }
          }
        }
        return updatedCourse;
      });

      if (oldThumbnail) {
        void deleteUnusedCourseAsset(this.db, this.storage, oldThumbnail)
          .catch((err) =>
            this.logger.warn(`Failed to delete old thumbnail: ${err.message}`),
          );
      }

      if (submittedForReview) {
        try {
          this.eventBus.publish(
            new CourseSubmittedForReviewEvent(
              Number(command.id),
              updatedCourse.title,
              Number(updatedCourse.instructorId),
            ),
          );
        } catch (err) {
          this.logger.error(
            `Failed to publish CourseSubmittedForReviewEvent: ${(err as Error).message}`,
          );
        }
      }

      return AdminCourseDtoMapper.toDetailDto(
        updatedCourse,
        this.storage,
        this.categoryCourseRepo,
        this.categoryRepo,
      );
    } catch (error) {
      this.logger.error(
        `Failed to update course id=${command.id}: ${error.message}`,
        error.stack,
      );

      if (
        command.data.thumbnailFile &&
        thumbnail &&
        thumbnail !== course.thumbnail
      ) {
        await this.storage.delete(thumbnail).catch(console.error);
      }
      throw error;
    }
  }
}
