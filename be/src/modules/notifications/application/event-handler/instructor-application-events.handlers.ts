import { EventsHandler } from '@nestjs/cqrs';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import {
  InstructorApplicationReviewedEvent,
  InstructorApplicationSubmittedEvent,
} from '@/modules/instructor-applications/application/event/instructor-application-events';

/**
 * Luồng đăng ký giảng viên mới (module instructor-applications) đã thay thế
 * module `teacher` cũ. Email duyệt/từ chối do email-outbox của module đó gửi,
 * ở đây chỉ đẩy thông báo in-app (realtime + inbox).
 */
@EventsHandler(InstructorApplicationSubmittedEvent)
export class InstructorApplicationSubmittedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}

  async handle(e: InstructorApplicationSubmittedEvent): Promise<void> {
    await this.notifications.notifyAdmins({
      type: NotificationType.TEACHER_APPLICATION_SUBMITTED,
      title: 'Hồ sơ giảng viên mới',
      body: `${e.applicantName ?? e.applicantEmail} vừa nộp hồ sơ giảng viên, chờ bạn xem xét.`,
      actionUrl: `/instructors/applications`,
      entityType: 'instructor_application',
      entityId: e.applicationId,
      data: {
        applicationId: e.applicationId,
        applicantUserId: e.userId,
        applicantName: e.applicantName,
      },
    });
  }
}

@EventsHandler(InstructorApplicationReviewedEvent)
export class InstructorApplicationReviewedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}

  async handle(e: InstructorApplicationReviewedEvent): Promise<void> {
    // Người nộp hồ sơ có thể chưa có tài khoản (userId = null) -> không có
    // ai để nhận thông báo in-app, email outbox đã lo phần thông báo.
    if (!e.userId) return;

    if (e.approved) {
      await this.notifications.notify({
        userId: e.userId,
        type: NotificationType.TEACHER_APPROVED,
        title: 'Hồ sơ giảng viên đã được duyệt',
        body: 'Chúc mừng! Bạn có thể bắt đầu tạo khoá học và nhận lớp.',
        // Đã được duyệt => user mang role giảng viên. '/profile' tồn tại ở
        // CẢ instructor app lẫn client app => deep link không thể ra 404.
        actionUrl: `/profile`,
        entityType: 'instructor_application',
        entityId: e.applicationId,
        data: { applicationId: e.applicationId },
      });
      return;
    }

    await this.notifications.notify({
      userId: e.userId,
      type: NotificationType.TEACHER_REJECTED,
      title: 'Hồ sơ giảng viên chưa được duyệt',
      body: e.reason ? `Lý do: ${e.reason}` : 'Vui lòng bổ sung và gửi lại hồ sơ.',
      // Bị từ chối => user vẫn là học viên, xem lại hồ sơ ở client app.
      actionUrl: `/instructor/profile`,
      entityType: 'instructor_application',
      entityId: e.applicationId,
      data: { applicationId: e.applicationId, reason: e.reason },
    });
  }
}
