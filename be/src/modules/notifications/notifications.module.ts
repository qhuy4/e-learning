import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';

import { NotificationOrmEntity } from '@/modules/notifications/infrastructure/entity/notification.orm-entity';
import { NotificationRepository } from '@/modules/notifications/infrastructure/repository/notification.repository';
import { NotificationService } from '@/modules/notifications/application/notification.service';
import { NotificationMailService } from '@/modules/notifications/application/mail/notification-mail.service';

import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';

import { NotificationsGateway } from '@/modules/notifications/presentation/notifications.gateway';
import { NotificationsController } from '@/modules/notifications/presentation/notifications.controller';
import { AdminNotificationsController } from '@/modules/notifications/presentation/admin-notifications.controller';

import { CourseApprovedNotificationHandler } from '@/modules/notifications/application/event-handler/course-approved.handler';
import { CourseRejectedNotificationHandler } from '@/modules/notifications/application/event-handler/course-rejected.handler';
import { CourseApprovedMailHandler } from '@/modules/notifications/application/event-handler/course-approved.mail.handler';
import { CourseRejectedMailHandler } from '@/modules/notifications/application/event-handler/course-rejected.mail.handler';

import {
  PaymentSucceededNotificationHandler,
  PaymentFailedNotificationHandler,
  OrderRefundedNotificationHandler,
  PaymentSucceededMailHandler,
  OrderRefundedMailHandler,
} from '@/modules/notifications/application/event-handler/payment-events.handlers';

import {
  EnrollmentCreatedNotificationHandler,
  EnrollmentCompletedNotificationHandler,
} from '@/modules/notifications/application/event-handler/enrollment-events.handlers';

import { ReviewCreatedNotificationHandler } from '@/modules/notifications/application/event-handler/review-events.handlers';

import {
  ReviewReportResolvedNotificationHandler,
  ReviewReportDismissedNotificationHandler,
} from '@/modules/notifications/application/event-handler/review-report-events.handlers';

import {
  BookingCreatedNotificationHandler,
  BookingStatusChangedNotificationHandler,
} from '@/modules/notifications/application/event-handler/booking-events.handlers';

import {
  QuestionCreatedNotificationHandler,
  QuestionAnsweredNotificationHandler,
} from '@/modules/notifications/application/event-handler/qa-events.handlers';

import {
  TeacherApplicationSubmittedNotificationHandler,
  TeacherReviewedNotificationHandler,
  TeacherReviewedMailHandler,
} from '@/modules/notifications/application/event-handler/teacher-events.handlers';

import {
  PayoutCreatedNotificationHandler,
  PayoutStatusChangedNotificationHandler,
} from '@/modules/notifications/application/event-handler/payout-events.handlers';

import {
  UserBlockedNotificationHandler,
  UserUnblockedNotificationHandler,
  UserBlockedMailHandler,
  UserUnblockedMailHandler,
} from '@/modules/notifications/application/event-handler/user-account-events.handlers';

import { AchievementAwardedNotificationHandler } from '@/modules/notifications/application/event-handler/achievement-events.handlers';

const EventHandlers = [
  CourseApprovedNotificationHandler,
  CourseRejectedNotificationHandler,
  CourseApprovedMailHandler,
  CourseRejectedMailHandler,

  PaymentSucceededNotificationHandler,
  PaymentFailedNotificationHandler,
  OrderRefundedNotificationHandler,
  PaymentSucceededMailHandler,
  OrderRefundedMailHandler,

  EnrollmentCreatedNotificationHandler,
  EnrollmentCompletedNotificationHandler,

  ReviewCreatedNotificationHandler,

  ReviewReportResolvedNotificationHandler,
  ReviewReportDismissedNotificationHandler,

  BookingCreatedNotificationHandler,
  BookingStatusChangedNotificationHandler,

  QuestionCreatedNotificationHandler,
  QuestionAnsweredNotificationHandler,

  TeacherApplicationSubmittedNotificationHandler,
  TeacherReviewedNotificationHandler,
  TeacherReviewedMailHandler,

  PayoutCreatedNotificationHandler,
  PayoutStatusChangedNotificationHandler,

  UserBlockedNotificationHandler,
  UserUnblockedNotificationHandler,
  UserBlockedMailHandler,
  UserUnblockedMailHandler,

  AchievementAwardedNotificationHandler,
];

@Module({
  imports: [
    TypeOrmModule.forFeature([NotificationOrmEntity, UserOrmEntity, CourseOrmEntity]),
    CqrsModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>(
          'JWT_SECRET',
          'elearning-jwt-secret-key-2026',
        ),
      }),
    }),
  ],
  controllers: [NotificationsController, AdminNotificationsController],
  providers: [
    NotificationRepository,
    NotificationService,
    NotificationMailService,
    NotificationsGateway,
    ...EventHandlers,
  ],
  exports: [NotificationService, NotificationRepository],
})
export class NotificationsModule {}
