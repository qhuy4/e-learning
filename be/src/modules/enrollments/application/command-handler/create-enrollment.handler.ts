import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { CreateEnrollmentCommand } from '@/modules/enrollments/application/command/create-enrollment.command';
import { Enrollment } from '@/modules/enrollments/domain/entity/enrollment.entity';
import { EnrollmentStatus } from '@/modules/enrollments/domain/enum/enrollment-status.enum';
import {
  ENROLLMENT_REPOSITORY,
  IEnrollmentRepository,
} from '@/modules/enrollments/domain/repository/enrollment.repository';
import { EnrollmentCreatedEvent } from '@/modules/enrollments/application/event/enrollment-created.event';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';

@CommandHandler(CreateEnrollmentCommand)
export class CreateEnrollmentHandler
  implements ICommandHandler<CreateEnrollmentCommand>
{
  private readonly logger = new Logger(CreateEnrollmentHandler.name);

  constructor(
    @Inject(ENROLLMENT_REPOSITORY)
    private readonly enrollmentRepository: IEnrollmentRepository,
    @InjectRepository(CourseOrmEntity)
    private readonly courseRepo: Repository<CourseOrmEntity>,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: CreateEnrollmentCommand) {
    const { userId, courseId, pricePaid, currency } = command.data;

    const existing = await this.enrollmentRepository.existsActiveByUserAndCourse(
      userId,
      courseId,
    );

    if (existing) {
      this.logger.warn(
        `Enrollment already exists for user ${userId}, course ${courseId}`,
      );
      return null;
    }

    const enrollment = Enrollment.restore({
      id: 0,
      userId,
      courseId,
      status: EnrollmentStatus.ACTIVE,
      progress: 0,
      pricePaid,
      currency,
      completedAt: null,
      lastAccessedAt: null,
      expiresAt: null,
      enrolledAt: new Date(),
      createdAt: new Date(),
      updatedAt: null,
    });

    const created = await this.enrollmentRepository.create(enrollment);

    this.logger.log(
      `Enrollment created: user ${userId}, course ${courseId}`,
    );

    const course = await this.courseRepo.findOne({
      where: { id: String(courseId) },
    });
    this.eventBus.publish(
      new EnrollmentCreatedEvent(
        Number(userId),
        Number(courseId),
        course?.title ?? null,
      ),
    );

    return created;
  }
}
