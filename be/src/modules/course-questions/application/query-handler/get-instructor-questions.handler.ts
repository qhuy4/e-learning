import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Brackets } from 'typeorm';
import { GetInstructorQuestionsQuery } from '@/modules/course-questions/application/query/get-instructor-questions.query';
import { CourseQuestionOrmEntity } from '@/modules/course-questions/infrastructure/entity/course-question.orm-entity';
import { CourseQuestionAnswerOrmEntity } from '@/modules/course-questions/infrastructure/entity/course-question-answer.orm-entity';

// The last visible turn from either participant determines who should respond next.
const ownerReplied = `COALESCE((
  SELECT reply.user_id = :instructorId
  FROM course_question_answers reply
  WHERE reply.question_id = q.id
    AND reply.status = 1
    AND reply.user_id IN (q.user_id, :instructorId)
  ORDER BY reply.id DESC
  LIMIT 1
), FALSE)`;

@QueryHandler(GetInstructorQuestionsQuery)
export class GetInstructorQuestionsHandler implements IQueryHandler<GetInstructorQuestionsQuery> {
  constructor(
    @InjectRepository(CourseQuestionOrmEntity)
    private readonly repo: Repository<CourseQuestionOrmEntity>,
  ) {}

  async execute(query: GetInstructorQuestionsQuery) {
    const { instructorId, options } = query;
    const { page, limit, courseId, status, keyword, answerState } = options;

    const qb = this.repo
      .createQueryBuilder('q')
      .leftJoinAndSelect('q.course', 'course')
      .leftJoinAndSelect('q.user', 'user')
      .where('course.instructor_id = :instructorId', { instructorId });

    if (courseId) {
      qb.andWhere('q.course_id = :courseId', { courseId });
    }

    if (status === 0) {
      qb.andWhere('q.status IN (0, 3)');
    } else if (status !== undefined) {
      qb.andWhere('q.status = :status', { status });
    }

    if (answerState) {
      qb.andWhere(answerState === 'answered' ? ownerReplied : `NOT ${ownerReplied}`);
    }

    if (keyword) {
      qb.andWhere(
        new Brackets((qb) => {
          qb.where('q.content ILIKE :keyword', {
            keyword: `%${keyword}%`,
          }).orWhere('user.name ILIKE :keyword', { keyword: `%${keyword}%` });
        }),
      );
    }

    qb.orderBy('q.last_activity_at', 'DESC', 'NULLS LAST')
      .addOrderBy('q.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [entities, total] = await qb.getManyAndCount();

    const ids = entities.map((e) => e.id);
    const answersByQuestion = new Map<string, { count: number; owner_replied: boolean }>();
    if (ids.length > 0) {
      const counts = await this.repo.createQueryBuilder('q')
        .select('q.id', 'question_id')
        .addSelect((count) => count.select('COUNT(*)::int')
          .from(CourseQuestionAnswerOrmEntity, 'a')
          .where('a.question_id = q.id'), 'count')
        .addSelect(ownerReplied, 'owner_replied')
        .where('q.id IN (:...ids)', { ids })
        .setParameter('instructorId', instructorId)
        .getRawMany<{ question_id: string; count: number; owner_replied: boolean }>();
      for (const row of counts) {
        answersByQuestion.set(row.question_id, row);
      }
    }

    const data = entities.map((q) => ({
      id: Number(q.id),
      courseId: Number(q.courseId),
      userId: Number(q.userId),
      content: q.content,
      status: q.status,
      lastActivityAt: q.lastActivityAt,
      createdAt: q.createdAt,
      course: q.course
        ? { id: Number(q.course.id), title: q.course.title }
        : undefined,
      user: q.user ? { id: Number(q.user.id), name: q.user.name } : undefined,
      answerCount: answersByQuestion.get(q.id)?.count ?? 0,
      hasInstructorAnswer: answersByQuestion.get(q.id)?.owner_replied ?? false,
    }));

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}
