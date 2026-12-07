import { CourseModerationRepository } from '../../infrastructure/repository/course-moderation.repository';
import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { ConflictException, ForbiddenException, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InstructorProfileTypeOrmEntity } from '@/modules/instructors/infrastructure/entity/instructor-profile.orm.entity';
import { ApprovalStatus } from '@/modules/instructors/domain/enum/instructor-profile.status';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { ReviewCourseCommand } from '@/modules/courses/application/command/review-course.command';
import { CourseApprovedEvent } from '@/modules/courses/application/event/course-approved.event';
import { CourseRejectedEvent } from '@/modules/courses/application/event/course-rejected.event';
import { AdminCourseRepository } from '@/modules/courses/infrastructure/repository/admin-course.repository';
import { requireCourseRejectionReason } from '../course-review-reason';

@CommandHandler(ReviewCourseCommand)
export class ReviewCourseHandler implements ICommandHandler<ReviewCourseCommand> {
  constructor(
    private readonly adminCourseRepository: AdminCourseRepository,
    private readonly moderation: CourseModerationRepository,
    @InjectRepository(InstructorProfileTypeOrmEntity)
    private readonly profileRepo: Repository<InstructorProfileTypeOrmEntity>,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: ReviewCourseCommand) {
    const { id, rejectReason } = command.data;
    const status = Number(command.data.status);
    const course = await this.adminCourseRepository.findById(id);
    if (!course) {
      throw new AppException(ErrorCode.COURSE_NOT_FOUND, HttpStatus.NOT_FOUND);
    }
    if (status === CourseStatus.APPROVED || status === CourseStatus.PUBLISHED) {
      const owner = await this.userRepo.findOne({ where: { id: Number(course.instructorId) } });
      const profile = await this.profileRepo.findOne({ where: { userId: Number(course.instructorId) } });
      if (owner?.role !== UserRole.ADMIN && profile?.approvalStatus !== ApprovalStatus.APPROVED) {
        throw new ForbiddenException('Hồ sơ giảng viên chưa được duyệt để xuất bản khóa học.');
      }
    }
    const allowed =
      (status === CourseStatus.APPROVED && course.status === CourseStatus.PENDING_REVIEW) ||
      (status === CourseStatus.REJECTED && [CourseStatus.PENDING_REVIEW, CourseStatus.REJECTED].includes(course.status)) ||
      (status === CourseStatus.PUBLISHED && [CourseStatus.PENDING_REVIEW, CourseStatus.APPROVED].includes(course.status));
    if (!allowed) throw new ConflictException('Không thể chuyển trạng thái khóa học qua thao tác xét duyệt này.');

    const reason =
      status === CourseStatus.REJECTED
        ? requireCourseRejectionReason(rejectReason)
        : undefined;
    if (status === CourseStatus.PUBLISHED) {
      await this.moderation.publish(id, command.data.reviewerId ?? 0);
    } else {
      await this.adminCourseRepository.review(id, status, course.status, reason);
    }
    const result = await this.adminCourseRepository.findById(id);

    const courseId = Number(course.id);
    const courseTitle = course.title;
    const instructorId = Number(course.instructorId);
    const reviewerId = command.data.reviewerId ? Number(command.data.reviewerId) : 0;

    if (status === CourseStatus.APPROVED || status === CourseStatus.PUBLISHED) {
      this.eventBus.publish(
        new CourseApprovedEvent(courseId, courseTitle, instructorId, reviewerId),
      );
    } else if (status === CourseStatus.REJECTED) {
      this.eventBus.publish(
        new CourseRejectedEvent(
          courseId,
          courseTitle,
          instructorId,
          reviewerId,
          reason ?? null,
        ),
      );
    }

    return result;
  }
}
