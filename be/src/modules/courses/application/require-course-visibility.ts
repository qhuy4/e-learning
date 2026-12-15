import { NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CourseStatus } from '../domain/enum/course-status.enum';

export async function requireSuspendedCourseAccess(
  db: DataSource,
  courseId: string | number,
  userId?: number,
) {
  if (!/^[1-9]\d{0,17}$/.test(String(courseId)))
    throw new NotFoundException('Không tìm thấy khóa học.');
  const [hidden] = await db.query(
    `SELECT 1 FROM courses c WHERE c.id=$1 AND c.status=$2
       AND NOT EXISTS (
         SELECT 1 FROM enrollments e WHERE e.course_id=c.id AND e.user_id=$3
           AND e.status IN (1,2) AND e.deleted_at IS NULL
       )`,
    [courseId, CourseStatus.SUSPENDED, userId ?? null],
  );
  if (hidden) throw new NotFoundException('Không tìm thấy khóa học.');
}
