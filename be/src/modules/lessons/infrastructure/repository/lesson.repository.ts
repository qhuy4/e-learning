import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { LessonOrmEntity } from '@/modules/lessons/infrastructure/entity/lesson.orm-entity';

import { Lesson } from '@/modules/lessons/domain/entity/lesson.entity';
import { ILessonRepository } from '@/modules/lessons/domain/repository/lesson.repository';
import { LessonMapper } from '@/modules/lessons/infrastructure/mapper/lesson.mapper';
import { assertCourseContentEditable, lockCourseContent } from '@/modules/courses/application/course-content-policy';

@Injectable()
export class LessonRepository implements ILessonRepository {
  constructor(
    @InjectRepository(LessonOrmEntity)
    private readonly repository: Repository<LessonOrmEntity>,
  ) {}

  async findById(id: number): Promise<Lesson | null> {
    const entity = await this.repository.findOne({
      where: {
        id: id.toString(),
      },
    });

    if (!entity) {
      return null;
    }

    return LessonMapper.toDomain(entity);
  }

  async findBySlug(sectionId: number, slug: string): Promise<Lesson | null> {
    const entity = await this.repository.findOne({
      where: {
        sectionId: sectionId.toString(),
        slug,
      },
    });

    if (!entity) {
      return null;
    }

    return LessonMapper.toDomain(entity);
  }

  async findGlobalBySlug(
    slug: string,
    courseSlug?: string,
  ): Promise<Lesson | null> {
    const qb = this.repository
      .createQueryBuilder('lesson')
      .where('lesson.slug = :slug', { slug })
      .andWhere('lesson.deleted_at IS NULL');

    if (courseSlug) {
      // Trùng slug giữa version/course → resolve đúng lesson của courseSlug đang mở
      qb.innerJoin('sections', 'section', 'section.id = lesson.section_id')
        .innerJoin('courses', 'course', 'course.id = section.course_id')
        .andWhere('course.slug = :courseSlug', { courseSlug })
        .andWhere('course.deleted_at IS NULL')
        .andWhere('section.deleted_at IS NULL');
    }

    const entity = await qb.getOne();

    if (!entity) {
      return null;
    }

    return LessonMapper.toDomain(entity);
  }

  async create(lesson: Lesson, appendToSection = false): Promise<Lesson> {
    return this.repository.manager.transaction(async (manager) => {
      await lockCourseContent(manager, { sectionId: lesson.sectionId });
      const repository = manager.getRepository(LessonOrmEntity);
      if (!appendToSection) return this.insertLesson(repository, lesson, lesson.position);

      const [section] = await manager.query(
        'SELECT id FROM sections WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
        [lesson.sectionId],
      );
      if (!section) throw new NotFoundException('Không tìm thấy chương.');

      const [{ position }] = await manager.query(
        'SELECT COALESCE(MAX(position), 0) + 1 AS position FROM lessons WHERE section_id = $1 AND deleted_at IS NULL',
        [lesson.sectionId],
      );
      return this.insertLesson(
        repository,
        lesson,
        Number(position),
      );
    });
  }

  private async insertLesson(
    repository: Repository<LessonOrmEntity>,
    lesson: Lesson,
    position: number,
  ): Promise<Lesson> {
    const entity = repository.create({
      sectionId: lesson.sectionId.toString(),
      title: lesson.title,
      slug: lesson.slug,
      type: lesson.type,
      videoProvider: lesson.videoProvider,
      videoSource: lesson.videoSource,
      thumbnail: lesson.thumbnail,
      duration: lesson.duration,
      content: lesson.content,
      position,
      publishedAt: lesson.publishedAt,
      status: lesson.status,
      isPreview: lesson.isPreview,
    });

    const saved = await repository.save(entity);

    // lessons.id do DB tự sinh (BIGSERIAL nextval) — entity dùng @PrimaryColumn
    // (không phải @PrimaryGeneratedColumn) nên TypeORM không populate id sau
    // INSERT → đọc lại bản ghi để trả về id thật (tránh id=NaN → null trong JSON)
    const persisted = await repository.findOne({
      where: { slug: saved.slug, sectionId: saved.sectionId },
    });

    return LessonMapper.toDomain(persisted ?? saved);
  }

  async update(lesson: Lesson): Promise<Lesson> {
    return this.repository.manager.transaction(async (manager) => {
      await lockCourseContent(manager, { lessonId: lesson.id! });
      const repository = manager.getRepository(LessonOrmEntity);
      const entity = await repository.preload({
      id: lesson.id!.toString(),
      sectionId: lesson.sectionId.toString(),
      title: lesson.title,
      slug: lesson.slug,
      type: lesson.type,
      videoProvider: lesson.videoProvider,
      videoSource: lesson.videoSource,
      thumbnail: lesson.thumbnail,
      duration: lesson.duration,
      content: lesson.content,
      position: lesson.position,
      publishedAt: lesson.publishedAt,
      status: lesson.status,
      isPreview: lesson.isPreview,
      });
      if (!entity) throw new NotFoundException('Không tìm thấy bài học.');
      return LessonMapper.toDomain(await repository.save(entity));
    });
  }

  async delete(id: number): Promise<void> {
    await this.repository.manager.transaction(async (manager) => {
      await lockCourseContent(manager, { lessonId: id });
      await manager.getRepository(LessonOrmEntity).softDelete(id);
    });
  }

  async findBySectionId(sectionId: number): Promise<Lesson[]> {
    const entities = await this.repository.find({
      where: {
        sectionId: sectionId.toString(),
      },
      order: {
        position: 'ASC',
      },
    });

    return entities.map((entity) => LessonMapper.toDomain(entity));
  }

  async reorder(
    courseId: number,
    sectionId: number,
    lessonIds: string[],
  ): Promise<void> {
    await this.repository.manager.transaction(async (manager) => {
      const [course] = await manager.query(
        `SELECT c.status, c.published_at AS "publishedAt" FROM courses c
         JOIN sections s ON s.course_id = c.id
         WHERE c.id = $1 AND s.id = $2
           AND c.deleted_at IS NULL AND s.deleted_at IS NULL
         FOR UPDATE OF c, s`,
        [courseId, sectionId],
      );
      if (!course)
        throw new NotFoundException(
          'Không tìm thấy chương trong khóa học này.',
        );
      assertCourseContentEditable(course);

      const lessons: { id: string }[] = await manager.query(
        'SELECT id FROM lessons WHERE section_id = $1 AND deleted_at IS NULL FOR UPDATE',
        [sectionId],
      );
      const ids = new Set(lessonIds);
      if (
        ids.size !== lessonIds.length ||
        lessons.length !== ids.size ||
        lessons.some(({ id }) => !ids.has(String(id)))
      ) {
        throw new ConflictException(
          'Danh sách bài học đã thay đổi. Vui lòng tải lại chương và thử lại.',
        );
      }

      await manager.query(
        `UPDATE lessons l
         SET position = ordered.position::int, updated_at = CURRENT_TIMESTAMP
         FROM unnest($2::bigint[]) WITH ORDINALITY AS ordered(id, position)
         WHERE l.section_id = $1 AND l.id = ordered.id
           AND l.deleted_at IS NULL AND l.position IS DISTINCT FROM ordered.position`,
        [sectionId, lessonIds],
      );
    });
  }
}
