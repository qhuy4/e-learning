export const NotificationType = {
  // Course
  COURSE_APPROVED: 'course.approved',
  COURSE_REJECTED: 'course.rejected',
  COURSE_PENDING_REVIEW: 'course.pending_review',

  // Payment / order
  PAYMENT_SUCCEEDED: 'payment.succeeded',
  PAYMENT_FAILED: 'payment.failed',
  ORDER_REFUNDED: 'order.refunded',

  // Enrollment
  ENROLLMENT_CREATED: 'enrollment.created',
  ENROLLMENT_COMPLETED: 'enrollment.completed',

  // Review
  REVIEW_CREATED: 'review.created',
  REVIEW_REPORTED: 'review.reported',
  REVIEW_REPORT_RESOLVED: 'review_report.resolved',
  REVIEW_REPORT_DISMISSED: 'review_report.dismissed',

  // Booking
  BOOKING_CREATED: 'booking.created',
  BOOKING_CONFIRMED: 'booking.confirmed',
  BOOKING_CANCELLED: 'booking.cancelled',
  BOOKING_COMPLETED: 'booking.completed',

  // Course Q&A
  QUESTION_CREATED: 'question.created',
  QUESTION_ANSWERED: 'question.answered',
  ANSWER_ACCEPTED: 'answer.accepted',

  // Instructor application / KYC
  TEACHER_APPLICATION_SUBMITTED: 'teacher.application_submitted',
  TEACHER_APPROVED: 'teacher.approved',
  TEACHER_REJECTED: 'teacher.rejected',

  // Instructor payout
  PAYOUT_CREATED: 'payout.created',
  PAYOUT_STATUS_CHANGED: 'payout.status_changed',

  // User account
  USER_BLOCKED: 'user.blocked',
  USER_UNBLOCKED: 'user.unblocked',

  // Achievement
  ACHIEVEMENT_AWARDED: 'achievement.awarded',
} as const;

export type NotificationTypeValue =
  (typeof NotificationType)[keyof typeof NotificationType];
