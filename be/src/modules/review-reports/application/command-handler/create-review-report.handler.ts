import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { ForbiddenException, HttpStatus, Inject, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { CreateReviewReportCommand } from '../command/create-review-report.command';
import { ReviewReportCreatedEvent } from '../event/review-report-created.event';
import {
  IReviewReportRepository,
  REVIEW_REPORT_REPOSITORY,
} from '../../domain/repository/review-report.repository';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { ReviewOrmEntity } from '@/modules/reviews/infrastructure/entity/review.orm-entity';

@CommandHandler(CreateReviewReportCommand)
export class CreateReviewReportHandler
  implements ICommandHandler<CreateReviewReportCommand>
{
  private readonly logger = new Logger(CreateReviewReportHandler.name);

  constructor(
    @Inject(REVIEW_REPORT_REPOSITORY)
    private readonly reportRepository: IReviewReportRepository,

    @InjectRepository(ReviewOrmEntity)
    private readonly reviewRepo: Repository<ReviewOrmEntity>,

    private readonly eventBus: EventBus,
  ) {}

  async execute(command: CreateReviewReportCommand) {
    const reviewId = Number(command.data.reviewId);
    const reporterId = Number(command.data.reporterId);
    const reason = String(command.data.reason ?? '').trim();

    if (!reason) {
      throw new AppException(
        ErrorCode.REVIEW_REPORT_INVALID_REASON,
        HttpStatus.BAD_REQUEST,
      );
    }

    const review = await this.reviewRepo.findOne({
      where: { id: String(reviewId) },
      relations: { course: true },
    });

    if (!review || review.deletedAt) {
      throw new AppException(ErrorCode.REVIEW_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    if (Number(review.userId) === reporterId) {
      throw new ForbiddenException(
        'Không thể báo cáo đánh giá của chính bạn.',
      );
    }

    const existed = await this.reportRepository.findByReviewAndReporter(
      reviewId,
      reporterId,
    );
    if (existed) {
      throw new AppException(
        ErrorCode.REVIEW_REPORT_ALREADY_EXISTS,
        HttpStatus.CONFLICT,
      );
    }

    const created = await this.reportRepository.create({
      reviewId,
      reportedBy: reporterId,
      reason,
      status: 0,
    });

    try {
      this.eventBus.publish(
        new ReviewReportCreatedEvent(
          Number(created.id),
          reviewId,
          reporterId,
          Number(review.userId),
          review.course?.title ?? null,
        ),
      );
    } catch (err) {
      this.logger.error(
        `Failed to publish ReviewReportCreatedEvent: ${(err as Error).message}`,
      );
    }

    return created;
  }
}
