import { EventsHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import {
  QuestionCreatedEvent,
  QuestionAnsweredEvent,
  QuestionFollowedUpEvent,
  AnswerAcceptedEvent,
} from '@/modules/course-questions/application/event/qa-events';

@EventsHandler(QuestionCreatedEvent, QuestionFollowedUpEvent)
export class QuestionCreatedNotificationHandler {
  constructor(
    private readonly notifications: NotificationService,
    @InjectRepository(CourseOrmEntity)
    private readonly courseRepo: Repository<CourseOrmEntity>,
  ) {}
  async handle(e: QuestionCreatedEvent | QuestionFollowedUpEvent): Promise<void> {
    const isFollowUp = e instanceof QuestionFollowedUpEvent;
    const course = isFollowUp
      ? await this.courseRepo.findOne({
          where: { id: String(e.courseId) },
          select: { id: true, instructorId: true, title: true },
        })
      : null;
    const instructorId = isFollowUp ? Number(course?.instructorId) : e.instructorId;
    const courseTitle = isFollowUp ? course?.title : e.courseTitle;
    if (!instructorId || instructorId === e.askerId) return;

    await this.notifications.notify({
      userId: instructorId,
      type: isFollowUp ? NotificationType.QUESTION_FOLLOWED_UP : NotificationType.QUESTION_CREATED,
      title: isFollowUp ? 'Có lượt hỏi tiếp trong khóa học' : 'Câu hỏi mới trong khóa học',
      body: `${e.askerName} ${isFollowUp ? 'hỏi tiếp' : 'hỏi'}${courseTitle ? ` về ${courseTitle}` : ''}: “${e.preview}${e.preview.length >= 80 ? '…' : ''}”`,
      actionUrl: `/qa/${e.questionId}?courseId=${e.courseId}`,
      entityType: 'question',
      entityId: e.questionId,
      data: {
        questionId: e.questionId,
        courseId: e.courseId,
        courseTitle,
        askerName: e.askerName,
      },
    });
  }
}

@EventsHandler(QuestionAnsweredEvent)
export class QuestionAnsweredNotificationHandler {
  constructor(
    private readonly notifications: NotificationService,
    @InjectRepository(CourseOrmEntity)
    private readonly courseRepo: Repository<CourseOrmEntity>,
  ) {}
  async handle(e: QuestionAnsweredEvent): Promise<void> {
    const course = e.courseId
      ? await this.courseRepo.findOne({
          where: { id: String(e.courseId) },
          select: { id: true, slug: true },
        })
      : null;

    await this.notifications.notify({
      userId: e.askerId,
      type: NotificationType.QUESTION_ANSWERED,
      title: 'Câu hỏi của bạn đã được trả lời',
      body: `${e.answererName} trả lời: "${e.preview}${e.preview.length >= 80 ? '…' : ''}"`,
      actionUrl: course?.slug
        ? `/courses/${course.slug}?tab=qa&question=${e.questionId}`
        : '/my-courses',
      entityType: 'question',
      entityId: e.questionId,
      data: {
        questionId: e.questionId,
        courseId: e.courseId,
        courseSlug: course?.slug ?? null,
        answererName: e.answererName,
      },
    });
  }
}

@EventsHandler(AnswerAcceptedEvent)
export class AnswerAcceptedNotificationHandler {
  constructor(
    private readonly notifications: NotificationService,
    @InjectRepository(CourseOrmEntity)
    private readonly courseRepo: Repository<CourseOrmEntity>,
  ) {}
  async handle(e: AnswerAcceptedEvent): Promise<void> {
    // Không tự thông báo khi người hỏi chấp nhận chính câu trả lời của mình.
    if (e.answererId === e.askerId) return;

    const course = e.courseId
      ? await this.courseRepo.findOne({
          where: { id: String(e.courseId) },
          select: { id: true, slug: true, instructorId: true },
        })
      : null;

    // Người trả lời có thể là giảng viên (dùng instructor app, route /qa/:id)
    // hoặc học viên (dùng client app, route /courses/:slug?tab=qa).
    // Chọn deep link theo đúng app của người nhận để không ra 404.
    const isInstructorAnswerer =
      !!course && Number(course.instructorId) === e.answererId;
    const actionUrl = isInstructorAnswerer
      ? `/qa/${e.questionId}`
      : course?.slug
        ? `/courses/${course.slug}?tab=qa&question=${e.questionId}`
        : '/my-courses';

    await this.notifications.notify({
      userId: e.answererId,
      type: NotificationType.ANSWER_ACCEPTED,
      title: 'Câu trả lời của bạn đã được chấp nhận',
      body: `${e.askerName ?? 'Người học'} đã chấp nhận câu trả lời của bạn cho câu hỏi.`,
      actionUrl,
      entityType: 'question',
      entityId: e.questionId,
      data: {
        questionId: e.questionId,
        courseId: e.courseId,
        courseSlug: course?.slug ?? null,
        askerName: e.askerName,
      },
    });
  }
}
