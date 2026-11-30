import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { Inject, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateReviewCommand } from '@/modules/reviews/application/command/create-review.command';
import { ReviewRepository } from '@/modules/reviews/infrastructure/repository/review.repository';
import {
  ENROLLMENT_REPOSITORY,
  IEnrollmentRepository,
} from '@/modules/enrollments/domain/repository/enrollment.repository';
import { ReviewCreatedEvent } from '@/modules/reviews/application/event/review-created.event';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';

@CommandHandler(CreateReviewCommand)
export class CreateReviewHandler implements ICommandHandler<CreateReviewCommand> {
  constructor(
    private readonly reviewRepository: ReviewRepository,
    @Inject(ENROLLMENT_REPOSITORY)
    private readonly enrollmentRepository: IEnrollmentRepository,
    @InjectRepository(CourseOrmEntity)
    private readonly courseRepo: Repository<CourseOrmEntity>,
    private readonly eventBus: EventBus,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
  ) {}

  async execute(command: CreateReviewCommand) {
    const { userId, courseId, rating, comment, imageUrls } = command;

    if (!rating || rating < 1 || rating > 5) {
      throw new BadRequestException('Số sao đánh giá phải từ 1 đến 5');
    }

    const isEnrolled = await this.enrollmentRepository.existsActiveByUserAndCourse(
      Number(userId),
      Number(courseId),
    );

    if (!isEnrolled) {
      throw new ForbiddenException(
        'Bạn cần mua hoặc đăng ký khóa học này để có thể gửi đánh giá.',
      );
    }

    const result = await this.reviewRepository.createOrUpdateReview({
      userId,
      courseId,
      rating,
      comment,
      imageUrls,
    });

    try {
      const course = await this.courseRepo.findOne({
        where: { id: String(courseId) },
      });
      const instructorId = course?.instructorId ? Number(course.instructorId) : null;
      const reviewer = await this.userRepo.findOne({
        where: { id: Number(userId) },
      });
      if (instructorId && result?.id && reviewer) {
        this.eventBus.publish(
          new ReviewCreatedEvent(
            Number(result.id),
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
      // swallow – notification là side-effect
    }

    return result;
  }
}
