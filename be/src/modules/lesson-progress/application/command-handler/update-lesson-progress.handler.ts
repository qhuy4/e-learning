import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { UpdateLessonProgressCommand } from '../command/update-lesson-progress.command';
import {
  ILessonProgressRepository,
  LESSON_PROGRESS_REPOSITORY,
} from '../../domain/repository/lesson-progress.repository';
import { LessonProgress } from '../../domain/entity/lesson-progress.entity';
import { Inject, Logger, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EnrollmentOrmEntity } from '@/modules/enrollments/infrastructure/entity/enrollment.orm-entity';
import { LessonOrmEntity } from '@/modules/lessons/infrastructure/entity/lesson.orm-entity';
import {
  LessonAccessService,
  LESSON_UNLOCK_PERCENT,
} from '@/modules/lessons/application/service/lesson-access.service';
import { LearningEvent } from '@/modules/achievements/application/event/learning.event';
import { AchievementCriteria } from '@/modules/achievements/domain/enum/achievement-criteria.enum';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { EnrollmentCompletedEvent } from '@/modules/enrollments/application/event/enrollment-completed.event';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { calculateCourseProgress } from '../../domain/course-progress';

@CommandHandler(UpdateLessonProgressCommand)
export class UpdateLessonProgressHandler implements ICommandHandler<UpdateLessonProgressCommand> {
  private readonly logger = new Logger(UpdateLessonProgressHandler.name);

  constructor(
    @Inject(LESSON_PROGRESS_REPOSITORY)
    private readonly lessonProgressRepository: ILessonProgressRepository,
    @InjectRepository(EnrollmentOrmEntity)
    private readonly enrollmentRepository: Repository<EnrollmentOrmEntity>,
    @InjectRepository(LessonOrmEntity)
    private readonly lessonRepository: Repository<LessonOrmEntity>,
    @InjectRepository(CourseOrmEntity)
    private readonly courseRepo: Repository<CourseOrmEntity>,
    private readonly lessonAccessService: LessonAccessService,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: UpdateLessonProgressCommand): Promise<LessonProgress> {
    // Chặn ghi tiến độ bài đang khóa (học tuần tự) — ví dụ gọi API trực tiếp
    // để "tự hoàn thành" bài chưa xem và mở khóa bài sau.
    const lesson = await this.lessonRepository.findOne({
      where: { id: command.lessonId.toString() },
    });
    if (
      lesson &&
      (await this.lessonAccessService.isLocked(lesson, command.userId))
    ) {
      throw new AppException(ErrorCode.LESSON_LOCKED, HttpStatus.FORBIDDEN);
    }

    const existing = await this.lessonProgressRepository.findByUserAndLesson(
      command.userId,
      command.lessonId,
    );

    let result: LessonProgress;
    const isCompleted = command.progressPercent >= LESSON_UNLOCK_PERCENT;

    if (!existing) {
      const progress = new LessonProgress(
        0,
        command.userId,
        command.courseId,
        command.lessonId,
        command.watchSeconds,
        command.progressPercent,
        isCompleted,
        isCompleted ? new Date() : undefined,
      );

      result = await this.lessonProgressRepository.create(progress);
    } else {
      existing.watchSeconds = Math.max(
        existing.watchSeconds,
        command.watchSeconds,
      );
      existing.progressPercent = Math.max(
        existing.progressPercent,
        command.progressPercent,
      );

      if (isCompleted) {
        existing.isCompleted = true;
        existing.completedAt ??= new Date();
      }

      result = await this.lessonProgressRepository.update(existing);
    }

    await this.syncEnrollmentProgress(command.userId, command.courseId).catch((err) =>
      this.logger.error(
        `Failed to sync enrollment progress: ${(err as Error).message}`,
      ),
    );

    if (result.isCompleted) {
      // @nestjs/cqrs v11: publish trả void → không chain .catch trực tiếp.
      void Promise.resolve()
        .then(() => {
          this.eventBus.publish(
            new LearningEvent(
              command.userId,
              AchievementCriteria.LESSONS_COMPLETED,
              {
                courseId: command.courseId,
                lessonId: command.lessonId,
              },
            ),
          );
        })
        .catch((err) =>
          this.logger.error(
            `Failed to publish learning event: ${(err as Error).message}`,
          ),
        );
    }

    return result;
  }

  private async syncEnrollmentProgress(userId: number, courseId: number) {
    const [allProgress, allLessons] = await Promise.all([
      this.lessonProgressRepository.findByUserAndCourse(userId, courseId),
      this.lessonRepository
        .createQueryBuilder('lesson')
        .innerJoin('lesson.section', 'section')
        .where('section.courseId = :courseId', {
          courseId: courseId.toString(),
        })
        .andWhere('section.deletedAt IS NULL')
        .andWhere('section.isActive = true')
        .select('lesson.id', 'id')
        .addSelect('lesson.duration', 'duration')
        .getRawMany<{ id: string; duration: number | null }>(),
    ]);

    if (allProgress.length === 0) return;

    const { progress, courseCompleted } = calculateCourseProgress(
      allProgress,
      allLessons,
    );

    const enrollment = await this.enrollmentRepository.findOne({
      where: { userId: userId.toString(), courseId: courseId.toString() },
    });
    const wasCompleted = !!enrollment?.completedAt;

    await this.enrollmentRepository.update(
      { userId: userId.toString(), courseId: courseId.toString() },
      {
        progress,
        ...(courseCompleted ? { completedAt: () => 'COALESCE(completed_at, CURRENT_TIMESTAMP)' } : {}),
      },
    );

    await this.enrollmentRepository.manager.query(
      `UPDATE learning_roadmap_stages s
       SET status = CASE WHEN $3 = 100 THEN 'COMPLETED' ELSE 'IN_PROGRESS' END,
           started_at = COALESCE(s.started_at, CURRENT_TIMESTAMP),
           completed_at = CASE WHEN $3 = 100
             THEN COALESCE(s.completed_at, CURRENT_TIMESTAMP)
             ELSE s.completed_at END,
           updated_at = CURRENT_TIMESTAMP
       FROM learning_roadmaps r
       WHERE s.roadmap_id = r.id AND r.user_id = $1
         AND r.status = 'ACTIVE' AND s.course_id = $2
         AND s.status IN ('PENDING','IN_PROGRESS') AND $3 > 0`,
      [userId, courseId, progress],
    );

    this.logger.debug(
      `Synced enrollment progress: userId=${userId}, courseId=${courseId}, progress=${progress}`,
    );

    if (courseCompleted && !wasCompleted) {
      try {
        const course = await this.courseRepo.findOne({
          where: { id: String(courseId) },
        });
        this.eventBus.publish(
          new EnrollmentCompletedEvent(
            userId,
            courseId,
            course?.title ?? null,
            course?.instructorId ? Number(course.instructorId) : null,
          ),
        );
      } catch (err) {
        this.logger.error(
          `Failed to publish EnrollmentCompletedEvent: ${(err as Error).message}`,
        );
      }
    }
  }
}
