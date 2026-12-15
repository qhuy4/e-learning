import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { ReviewOrmEntity } from '@/modules/reviews/infrastructure/entity/review.orm-entity';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import {
  ReviewReportResolvedEvent,
  ReviewReportDismissedEvent,
} from '@/modules/review-reports/application/event/review-report-outcome.event';
import { ReviewReportCreatedEvent } from '@/modules/review-reports/application/event/review-report-created.event';

/**
 * Resolved/Dismissed được gửi cho người báo cáo (học viên, client app),
 * nên deep link trỏ về trang khoá học (theo slug) chứa đánh giá bị báo cáo.
 */
abstract class ReviewReportOutcomeNotificationBase {
  constructor(
    protected readonly notifications: NotificationService,
    protected readonly reviewRepo: Repository<ReviewOrmEntity>,
    protected readonly courseRepo: Repository<CourseOrmEntity>,
  ) {}

  protected async courseActionUrl(reviewId: number): Promise<string> {
    try {
      const review = await this.reviewRepo.findOne({
        where: { id: String(reviewId) },
        select: { id: true, courseId: true },
      });
      const course = review?.courseId
        ? await this.courseRepo.findOne({
            where: { id: String(review.courseId) },
            select: { id: true, slug: true },
          })
        : null;
      return course?.slug ? `/courses/${course.slug}` : `/courses`;
    } catch {
      return `/courses`;
    }
  }
}

@EventsHandler(ReviewReportCreatedEvent)
export class ReviewReportCreatedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: ReviewReportCreatedEvent): Promise<void> {
    await this.notifications.notifyAdmins({
      type: NotificationType.REVIEW_REPORTED,
      title: 'Báo cáo đánh giá mới',
      body: e.courseTitle
        ? `Có báo cáo vi phạm ở đánh giá khoá "${e.courseTitle}", chờ bạn xử lý.`
        : 'Có báo cáo vi phạm ở đánh giá khoá học, chờ bạn xử lý.',
      actionUrl: `/review-reports/${e.reportId}`,
      entityType: 'review_report',
      entityId: e.reportId,
      data: {
        reportId: e.reportId,
        reviewId: e.reviewId,
        reporterId: e.reporterId,
        reviewAuthorId: e.reviewAuthorId,
      },
    });
  }
}

@EventsHandler(ReviewReportResolvedEvent)
export class ReviewReportResolvedNotificationHandler
  extends ReviewReportOutcomeNotificationBase
  implements IEventHandler<ReviewReportResolvedEvent>
{
  constructor(
    notifications: NotificationService,
    @InjectRepository(ReviewOrmEntity)
    reviewRepo: Repository<ReviewOrmEntity>,
    @InjectRepository(CourseOrmEntity)
    courseRepo: Repository<CourseOrmEntity>,
  ) {
    super(notifications, reviewRepo, courseRepo);
  }

  async handle(e: ReviewReportResolvedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.reporterId,
      type: NotificationType.REVIEW_REPORT_RESOLVED,
      title: 'Báo cáo đánh giá đã được xử lý',
      body: 'Cảm ơn bạn đã báo cáo. Quản trị viên đã tiếp nhận và xử lý.',
      actionUrl: await this.courseActionUrl(e.reviewId),
      entityType: 'review_report',
      entityId: e.reportId,
      data: { reportId: e.reportId, reviewId: e.reviewId },
    });
  }
}

@EventsHandler(ReviewReportDismissedEvent)
export class ReviewReportDismissedNotificationHandler
  extends ReviewReportOutcomeNotificationBase
  implements IEventHandler<ReviewReportDismissedEvent>
{
  constructor(
    notifications: NotificationService,
    @InjectRepository(ReviewOrmEntity)
    reviewRepo: Repository<ReviewOrmEntity>,
    @InjectRepository(CourseOrmEntity)
    courseRepo: Repository<CourseOrmEntity>,
  ) {
    super(notifications, reviewRepo, courseRepo);
  }

  async handle(e: ReviewReportDismissedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.reporterId,
      type: NotificationType.REVIEW_REPORT_DISMISSED,
      title: 'Báo cáo đánh giá đã được xem xét',
      body: 'Quản trị viên đã xem xét báo cáo của bạn và không có vi phạm.',
      actionUrl: await this.courseActionUrl(e.reviewId),
      entityType: 'review_report',
      entityId: e.reportId,
      data: { reportId: e.reportId, reviewId: e.reviewId },
    });
  }
}
