import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { CourseQuestionOrmEntity } from '@/modules/course-questions/infrastructure/entity/course-question.orm-entity';
import { CourseQuestionAnswerOrmEntity } from '@/modules/course-questions/infrastructure/entity/course-question-answer.orm-entity';
import { ICourseQuestionRepository } from '@/modules/course-questions/domain/repository/course-question.repository';
import { CourseQuestionMapper } from '@/modules/course-questions/infrastructure/mapper/course-question.mapper';

@Injectable()
export class CourseQuestionRepository implements ICourseQuestionRepository {
  constructor(
    @InjectRepository(CourseQuestionOrmEntity)
    private readonly repository: Repository<CourseQuestionOrmEntity>,
    @InjectRepository(CourseQuestionAnswerOrmEntity)
    private readonly answerRepository: Repository<CourseQuestionAnswerOrmEntity>,
  ) {}

  async findAll(options: {
    page: number;
    limit: number;
    courseId?: number;
    status?: number;
    keyword?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const { page, limit, courseId, status, keyword, sortBy, sortOrder } = options;

    const query = this.repository
      .createQueryBuilder('q')
      .leftJoinAndSelect('q.course', 'course')
      .leftJoinAndSelect('q.user', 'user')
      .leftJoinAndSelect('q.answers', 'answers')
      .leftJoinAndSelect('answers.user', 'answerUser');

    if (courseId) {
      query.andWhere('q.course_id = :courseId', { courseId });
    }

    if (status === 0) {
      query.andWhere('q.status IN (0, 3)');
    } else if (status !== undefined) {
      query.andWhere('q.status = :status', { status });
    }

    if (keyword) {
      query.andWhere(
        new Brackets((qb) => {
          qb.where('q.content ILIKE :keyword', { keyword: `%${keyword}%` })
            .orWhere('user.name ILIKE :keyword', { keyword: `%${keyword}%` });
        }),
      );
    }

    const sortableColumns: Record<string, string> = {
      createdAt: 'q.created_at',
      lastActivityAt: 'q.last_activity_at',
    };

    const sortKey = sortBy && sortableColumns[sortBy] ? sortableColumns[sortBy] : 'q.last_activity_at';
    const sortDirection: 'ASC' | 'DESC' = sortOrder?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    query
      .orderBy(sortKey, sortDirection)
      .skip((page - 1) * limit)
      .take(limit);

    const [entities, total] = await query.getManyAndCount();

    const data = entities.map((entity) => CourseQuestionMapper.toDomain(entity));

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findById(id: number) {
    const entity = await this.repository.findOne({
      where: { id: id.toString() },
      relations: { course: true, user: true, answers: { user: true } },
      order: { answers: { createdAt: 'ASC', id: 'ASC' } },
    });
    if (!entity) return null;
    return CourseQuestionMapper.toDomain(entity);
  }

  async updateStatus(id: number, status: number, expectedStatus?: number) {
    const where = expectedStatus === undefined
      ? { id: String(id) }
      : { id: String(id), status: expectedStatus };
    const { affected } = await this.repository.update(where, { status });
    if (!affected) return null;
    return this.findById(id);
  }

  async delete(id: number) {
    await this.repository.manager.transaction(async (manager) => {
      const questions = manager.getRepository(CourseQuestionOrmEntity);
      const question = await questions.findOne({
        where: { id: String(id) },
        lock: { mode: 'pessimistic_write' },
      });
      if (!question) return;

      await manager.getRepository(CourseQuestionAnswerOrmEntity).delete({ questionId: question.id });
      await questions.delete(question.id);
    });
  }

  async updateAnswerStatus(id: number, status: number) {
    await this.answerRepository.update(id.toString(), { status });
    const answer = await this.answerRepository.findOne({
      where: { id: id.toString() },
      relations: { user: true },
    });
    return answer;
  }

  async acceptAnswer(questionId: number, answerId: number, accept: boolean) {
    return this.repository.manager.transaction(async (manager) => {
      const answers = manager.getRepository(CourseQuestionAnswerOrmEntity);
      const target = await answers.findOne({
        where: { id: String(answerId), questionId: String(questionId), status: 1 },
      });
      if (!target) return null;

      if (accept) {
        const changed = !target.isAccepted;
        // Mỗi câu hỏi chỉ giữ tối đa 1 câu trả lời được chấp nhận.
        await answers.update(
          { questionId: String(questionId), isAccepted: true },
          { isAccepted: false, acceptedAt: null },
        );
        if (changed) {
          await answers.update(String(answerId), {
            isAccepted: true,
            acceptedAt: new Date(),
          });
          await manager
            .getRepository(CourseQuestionOrmEntity)
            .update(String(questionId), { lastActivityAt: new Date() });
        }
        return { answererId: Number(target.userId), answerId, changed };
      }

      const changed = target.isAccepted;
      if (changed) {
        await answers.update(String(answerId), {
          isAccepted: false,
          acceptedAt: null,
        });
        await manager
          .getRepository(CourseQuestionOrmEntity)
          .update(String(questionId), { lastActivityAt: new Date() });
      }
      return { answererId: Number(target.userId), answerId, changed };
    });
  }

  async deleteAnswer(id: number) {
    await this.answerRepository.delete(id.toString());
  }
}
