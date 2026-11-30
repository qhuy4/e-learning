import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import {
  QuestionCreatedEvent,
  QuestionAnsweredEvent,
} from '@/modules/course-questions/application/event/qa-events';

@EventsHandler(QuestionCreatedEvent)
export class QuestionCreatedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: QuestionCreatedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.instructorId,
      type: NotificationType.QUESTION_CREATED,
      title: 'Câu hỏi mới trong khoá học',
      body: `${e.askerName} hỏi: "${e.preview}${e.preview.length >= 80 ? '…' : ''}"`,
      actionUrl: `/qa/${e.questionId}`,
      entityType: 'question',
      entityId: e.questionId,
      data: { questionId: e.questionId, courseId: e.courseId, askerName: e.askerName },
    });
  }
}

@EventsHandler(QuestionAnsweredEvent)
export class QuestionAnsweredNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: QuestionAnsweredEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.askerId,
      type: NotificationType.QUESTION_ANSWERED,
      title: 'Câu hỏi của bạn đã được trả lời',
      body: `${e.answererName} trả lời: "${e.preview}${e.preview.length >= 80 ? '…' : ''}"`,
      actionUrl: `/courses/qa/${e.questionId}`,
      entityType: 'question',
      entityId: e.questionId,
      data: { questionId: e.questionId, answererName: e.answererName },
    });
  }
}
