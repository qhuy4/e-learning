import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import { ReviewCreatedEvent } from '@/modules/reviews/application/event/review-created.event';

@EventsHandler(ReviewCreatedEvent)
export class ReviewCreatedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: ReviewCreatedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.instructorId,
      type: NotificationType.REVIEW_CREATED,
      title: 'Đánh giá mới cho khoá học',
      body: `${e.reviewerName} đã đánh giá ${e.rating}★${e.comment ? `: "${e.comment.substring(0, 60)}${e.comment.length > 60 ? '…' : ''}"` : ''}`,
      actionUrl: `/courses/${e.courseId}/reviews`,
      entityType: 'review',
      entityId: e.reviewId,
      data: {
        reviewId: e.reviewId,
        courseId: e.courseId,
        courseTitle: e.courseTitle,
        rating: e.rating,
        reviewerName: e.reviewerName,
      },
    });
  }
}
