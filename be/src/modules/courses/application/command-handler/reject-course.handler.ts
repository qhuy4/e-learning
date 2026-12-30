import { ConflictException, HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { RejectCourseCommand } from '../command/reject-course.command';
import { CourseRejectedEvent } from '../event/course-rejected.event';
import { CourseRepository } from '../../infrastructure/repository/course.repository';
import { CourseStatus } from '../../domain/enum/course-status.enum';
import { requireCourseRejectionReason } from '../course-review-reason';

@CommandHandler(RejectCourseCommand)
@Injectable()
export class RejectCourseHandler
  implements ICommandHandler<RejectCourseCommand>
{
  constructor(
    private readonly courseRepository: CourseRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RejectCourseCommand): Promise<void> {
    const course = await this.courseRepository.findById(command.id);

    if (!course) {
      throw new AppException(ErrorCode.COURSE_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    const previousStatus = course.status;
    if (previousStatus !== CourseStatus.PENDING_REVIEW && previousStatus !== CourseStatus.REJECTED) {
      throw new ConflictException('Chỉ có thể từ chối khóa học đang chờ duyệt hoặc cập nhật lý do từ chối.');
    }
    course.status = CourseStatus.REJECTED;
    course.reviewedAt = new Date();
    course.reviewedBy = command.reviewerId;
    course.rejectReason = requireCourseRejectionReason(command.reason);

    await this.courseRepository.update(course, previousStatus);

    this.eventBus.publish(
      new CourseRejectedEvent(
        Number(course.id),
        course.title,
        Number(course.instructorId),
        command.reviewerId,
        command.reason ?? null,
      ),
    );
  }
}
