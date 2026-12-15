import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import {
  Inject,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { CreateReviewCommand } from '@/modules/reviews/application/command/create-review.command';
import { ReviewRepository } from '@/modules/reviews/infrastructure/repository/review.repository';
import {
  ENROLLMENT_REPOSITORY,
  IEnrollmentRepository,
} from '@/modules/enrollments/domain/repository/enrollment.repository';
import { SkillAssessmentRunService } from '@/modules/skill-profiling/application/skill-assessment-run.service';
import { ReviewCreatedEvent } from '@/modules/reviews/application/event/review-created.event';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@CommandHandler(CreateReviewCommand)
export class CreateReviewHandler implements ICommandHandler<CreateReviewCommand> {
  constructor(
    private readonly reviewRepository: ReviewRepository,
    @Inject(ENROLLMENT_REPOSITORY)
    private readonly enrollmentRepository: IEnrollmentRepository,
    private readonly assessmentRuns: SkillAssessmentRunService,
    @InjectRepository(CourseOrmEntity)
    private readonly courseRepo: Repository<CourseOrmEntity>,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: CreateReviewCommand) {
    const { userId, courseId, rating, comment, imageUrls } = command;

    if (!rating || rating < 1 || rating > 5) {
      throw new BadRequestException('Số sao đánh giá phải từ 1 đến 5');
    }

    // 1. Enforce requirement: User MUST be enrolled in the course to leave a review
    const isEnrolled =
      await this.enrollmentRepository.existsActiveByUserAndCourse(
        Number(userId),
        Number(courseId),
      );

    if (!isEnrolled) {
      throw new ForbiddenException(
        'Bạn cần mua hoặc đăng ký khóa học này để có thể gửi đánh giá.',
      );
    }

    // 2. Save or update review with review images
    const review = await this.reviewRepository.createOrUpdateReview({
      userId,
      courseId,
      rating,
      comment,
      imageUrls,
    });
    await this.assessmentRuns.onEvidenceChangedForCourse(review!.courseId);

    try {
      const course = await this.courseRepo.findOne({
        where: { id: String(courseId) },
      });
      const instructorId = course?.instructorId ? Number(course.instructorId) : null;
      const reviewer = await this.userRepo.findOne({
        where: { id: Number(userId) },
      });
      if (instructorId && review?.id && reviewer) {
        this.eventBus.publish(
          new ReviewCreatedEvent(
            Number(review.id),
            Number(courseId),
            course?.title ?? null,
            instructorId,
            Number(userId),
            reviewer.name ?? 'Học viên',
            Number(rating),
            comment ?? null,
          ),
        );
      }
    } catch {
      // swallow - notification là side-effect, không chặn luồng đánh giá
    }

    return review;
  }
}
