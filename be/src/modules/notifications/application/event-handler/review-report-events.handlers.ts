import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import {
  ReviewReportResolvedEvent,
  ReviewReportDismissedEvent,
} from '@/modules/review-reports/application/event/review-report-outcome.event';

@EventsHandler(ReviewReportResolvedEvent)
export class ReviewReportResolvedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: ReviewReportResolvedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.reporterId,
      type: NotificationType.REVIEW_REPORT_RESOLVED,
      title: 'Báo cáo đánh giá đã được xử lý',
      body: 'Cảm ơn bạn đã báo cáo. Quản trị viên đã tiếp nhận và xử lý.',
      actionUrl: `/courses`,
      entityType: 'review_report',
      entityId: e.reportId,
      data: { reportId: e.reportId, reviewId: e.reviewId },
    });
  }
}

@EventsHandler(ReviewReportDismissedEvent)
export class ReviewReportDismissedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: ReviewReportDismissedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.reporterId,
      type: NotificationType.REVIEW_REPORT_DISMISSED,
      title: 'Báo cáo đánh giá đã được xem xét',
      body: 'Quản trị viên đã xem xét báo cáo của bạn và không có vi phạm.',
      actionUrl: `/courses`,
      entityType: 'review_report',
      entityId: e.reportId,
      data: { reportId: e.reportId, reviewId: e.reviewId },
    });
  }
}
