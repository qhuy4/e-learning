import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LessonQuizOrmEntity } from '../entity/lesson-quiz.orm-entity';
import { LessonQuiz } from '../../domain/entity/lesson-quiz.entity';
import { ILessonQuizRepository } from '../../domain/repository/lesson-quiz.repository';
import { LessonQuizMapper } from '../mapper/lesson-quiz.mapper';
import { lockCourseContent } from '@/modules/courses/application/course-content-policy';
import { lockQuiz } from '../../application/quiz-content-policy';

@Injectable()
export class LessonQuizRepository implements ILessonQuizRepository {
  constructor(@InjectRepository(LessonQuizOrmEntity) private readonly repository: Repository<LessonQuizOrmEntity>) {}

  async findByLessonId(lessonId: number): Promise<LessonQuiz[]> {
    const entities = await this.repository.find({ where: { lessonId: lessonId.toString() } });
    return entities.map((entity) => LessonQuizMapper.toDomain(entity));
  }

  async create(lessonQuiz: LessonQuiz, instructorId?: number | null): Promise<LessonQuiz> {
    return this.repository.manager.transaction(async (manager) => {
      await lockQuiz(manager, lessonQuiz.quizId);
      await lockCourseContent(manager, { lessonId: lessonQuiz.lessonId }, instructorId);
      const repository = manager.getRepository(LessonQuizOrmEntity);
      const entity = repository.create({
        lessonId: lessonQuiz.lessonId.toString(),
        quizId: lessonQuiz.quizId.toString(),
      });
      return LessonQuizMapper.toDomain(await repository.save(entity));
    });
  }

  async delete(lessonId: number, quizId: number, instructorId?: number | null): Promise<void> {
    await this.repository.manager.transaction(async (manager) => {
      await lockQuiz(manager, quizId);
      await lockCourseContent(manager, { lessonId }, instructorId);
      await manager.getRepository(LessonQuizOrmEntity).delete({
        lessonId: lessonId.toString(),
        quizId: quizId.toString(),
      });
    });
  }
}
