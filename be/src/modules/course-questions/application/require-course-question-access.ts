import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { EnrollmentStatus } from '@/modules/enrollments/domain/enum/enrollment-status.enum';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';

export async function requireCourseQuestionAccess(
  db: DataSource,
  courseId: number,
  userId?: number,
  instructorOnly = false,
): Promise<number> {
  const [course] = await db.query<{
    instructor_id: string;
    status: number;
    owns_course: boolean | null;
    enrolled: boolean;
  }[]>(
    `SELECT c.instructor_id, c.status, (c.instructor_id = $2) AS owns_course,
            EXISTS (
              SELECT 1 FROM enrollments e
              WHERE e.course_id = c.id AND e.user_id = $2
                AND e.status IN ($3, $4) AND e.deleted_at IS NULL
            ) AS enrolled
     FROM courses c WHERE c.id = $1 AND c.deleted_at IS NULL`,
    [courseId, userId ?? null, EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED],
  );

  if (!course) throw new NotFoundException('Không tìm thấy khóa học.');
  if (course.owns_course) return Number(course.instructor_id);
  if (instructorOnly) {
    throw new ForbiddenException('Bạn không có quyền truy cập hỏi đáp của khóa học này.');
  }
  if (course.status === CourseStatus.PUBLISHED ||
      (course.status === CourseStatus.SUSPENDED && course.enrolled)) {
    return Number(course.instructor_id);
  }
  throw new NotFoundException('Không tìm thấy khóa học.');
}
