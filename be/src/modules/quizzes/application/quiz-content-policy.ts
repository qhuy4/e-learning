import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { assertCourseContentEditable } from '@/modules/courses/application/course-content-policy';

export async function lockQuiz(manager: EntityManager, quizId: string | number): Promise<void> {
  const [quiz] = await manager.query('SELECT id FROM quizzes WHERE id = $1 FOR UPDATE', [quizId]);
  if (!quiz) throw new NotFoundException('Không tìm thấy quiz.');
}

export async function lockEditableQuiz(manager: EntityManager, quizId: string | number, isAdmin: boolean): Promise<void> {
  await lockQuiz(manager, quizId);
  const courses = await manager.query(
    `SELECT c.status, c.published_at AS "publishedAt"
     FROM courses c
     WHERE c.deleted_at IS NULL AND EXISTS (
       SELECT 1 FROM lesson_quizzes lq
       JOIN lessons l ON l.id = lq.lesson_id
       JOIN sections s ON s.id = l.section_id
       WHERE lq.quiz_id = $1 AND s.course_id = c.id
     )
     ORDER BY c.id FOR UPDATE OF c`,
    [quizId],
  );
  if (isAdmin && courses.length > 0) {
    throw new ForbiddenException('Quản trị viên chỉ được xem quiz đã gắn vào bài học.');
  }
  for (const course of courses) assertCourseContentEditable(course);
}
