import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GetCourseProgressQuery } from '../query/get-course-progress.query';
import { ILessonProgressRepository, LESSON_PROGRESS_REPOSITORY } from '../../domain/repository/lesson-progress.repository';
import { LessonOrmEntity } from '@/modules/lessons/infrastructure/entity/lesson.orm-entity';
import { calculateCourseProgress } from '../../domain/course-progress';

@QueryHandler(GetCourseProgressQuery)
export class GetCourseProgressHandler implements IQueryHandler<GetCourseProgressQuery> {
  constructor(
    @Inject(LESSON_PROGRESS_REPOSITORY)
    private readonly lessonProgressRepository: ILessonProgressRepository,
    @InjectRepository(LessonOrmEntity)
    private readonly lessonRepository: Repository<LessonOrmEntity>,
  ) {}

  async execute(query: GetCourseProgressQuery) {
    const [progresses, allLessons] = await Promise.all([
      this.lessonProgressRepository.findByUserAndCourse(query.userId, query.courseId),
      this.lessonRepository
        .createQueryBuilder('lesson')
        .innerJoin('lesson.section', 'section')
        .where('section.courseId = :courseId', { courseId: query.courseId.toString() })
        .andWhere('section.deletedAt IS NULL')
        .andWhere('section.isActive = true')
        .select('lesson.id', 'id')
        .addSelect('lesson.duration', 'duration')
        .getRawMany<{ id: string; duration: number | null }>(),
    ]);

    const { progress, completedLessons, totalLessons, lessons } = calculateCourseProgress(progresses, allLessons);

    return {
      courseId: query.courseId,
      totalProgress: progress,
      completedLessons,
      totalLessons,
      lessons,
    };
  }
}
