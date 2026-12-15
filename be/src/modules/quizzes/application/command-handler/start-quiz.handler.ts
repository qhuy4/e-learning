import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ForbiddenException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StartQuizCommand } from '../command/start-quiz.command';
import { QuizAttemptLifecycleService } from '../service/quiz-attempt-lifecycle.service';
import { LessonQuizOrmEntity } from '../../infrastructure/entity/lesson-quiz.orm-entity';
import { LessonOrmEntity } from '@/modules/lessons/infrastructure/entity/lesson.orm-entity';
import { SectionOrmEntity } from '@/modules/sections/infrastructure/entity/section.orm-entity';
import { LessonAccessService } from '@/modules/lessons/application/service/lesson-access.service';
import { ENROLLMENT_REPOSITORY, IEnrollmentRepository } from '@/modules/enrollments/domain/repository/enrollment.repository';

@CommandHandler(StartQuizCommand)
export class StartQuizHandler implements ICommandHandler<StartQuizCommand> {
  constructor(
    @Inject(ENROLLMENT_REPOSITORY) private readonly enrollments: IEnrollmentRepository,
    @InjectRepository(LessonQuizOrmEntity) private readonly mappings: Repository<LessonQuizOrmEntity>,
    @InjectRepository(LessonOrmEntity) private readonly lessons: Repository<LessonOrmEntity>,
    @InjectRepository(SectionOrmEntity) private readonly sections: Repository<SectionOrmEntity>,
    private readonly access: LessonAccessService,
    private readonly lifecycle: QuizAttemptLifecycleService,
  ) {}

  async execute(command: StartQuizCommand) {
    const userId = Number(command.userId);
    const mappings = await this.mappings.find({ where: { quizId: command.quizId } });
    for (const mapping of mappings) {
      const lesson = await this.lessons.findOne({ where: { id: mapping.lessonId } });
      const section = lesson && await this.sections.findOne({ where: { id: lesson.sectionId } });
      if (lesson && section &&
          await this.enrollments.existsActiveByUserAndCourse(userId, Number(section.courseId)) &&
          !await this.access.isLocked(lesson, userId)) {
        return this.lifecycle.start(Number(command.quizId), userId);
      }
    }
    throw new ForbiddenException('Bạn cần đăng ký và mở khóa bài học trước khi làm bài kiểm tra.');
  }
}
