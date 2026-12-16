import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { CourseStatus } from '../domain/enum/course-status.enum';

interface CourseContentState {
  status: number;
  publishedAt: Date | string | null;
}

export function canEditCourseContent(course: CourseContentState): boolean {
  return course.publishedAt == null &&
    (Number(course.status) === CourseStatus.DRAFT || Number(course.status) === CourseStatus.REJECTED);
}

export function assertCourseContentEditable(course: CourseContentState | null): void {
  if (!course) throw new NotFoundException('Không tìm thấy khóa học.');
  if (!canEditCourseContent(course)) {
    throw new ForbiddenException(
      'Chỉ có thể chỉnh sửa bản nháp hoặc bản bị từ chối chưa từng xuất bản. Hãy tạo phiên bản mới để cập nhật khóa học đã xuất bản.',
    );
  }
}

export async function lockCourseContent(
  manager: EntityManager,
  target: { courseId: string | number } | { sectionId: string | number } | { lessonId: string | number },
  instructorId?: number | null,
): Promise<void> {
  const byCourse = 'courseId' in target;
  const byLesson = 'lessonId' in target;
  const path = byCourse ? '' : 'JOIN sections s ON s.course_id = c.id AND s.deleted_at IS NULL';
  const lesson = byLesson ? 'JOIN lessons l ON l.section_id = s.id AND l.deleted_at IS NULL' : '';
  const id = byCourse ? target.courseId : byLesson ? target.lessonId : target.sectionId;
  const table = byCourse ? 'c' : byLesson ? 'l' : 's';
  const [course] = await manager.query(
    `SELECT c.status, c.published_at AS "publishedAt", c.instructor_id AS "instructorId"
     FROM courses c ${path} ${lesson}
     WHERE ${table}.id = $1 AND c.deleted_at IS NULL
     FOR UPDATE OF c`,
    [id],
  );
  if (course && instructorId != null && Number(course.instructorId) !== Number(instructorId)) {
    throw new ForbiddenException('Bạn chỉ có thể chỉnh sửa nội dung khóa học của mình.');
  }
  assertCourseContentEditable(course ?? null);
}
