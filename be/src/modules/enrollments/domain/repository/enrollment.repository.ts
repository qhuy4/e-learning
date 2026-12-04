import { Enrollment } from '@/modules/enrollments/domain/entity/enrollment.entity';

export const ENROLLMENT_REPOSITORY = Symbol('ENROLLMENT_REPOSITORY');

/** Dòng kết quả của raw query tiến độ bài học (instructor getProgress). */
export interface LessonProgressRow {
  sectionId: number | string;
  sectionTitle: string;
  sectionPosition: number;
  lessonId: number | string;
  lessonTitle: string;
  lessonType: string;
  lessonDuration: number | null;
  lessonPosition: number;
  watchSeconds: number;
  progressPercent: number;
  isCompleted: boolean;
  completedAt: Date | null;
}

export interface IEnrollmentRepository {
  findAll(options: {
    page: number;
    limit: number;
    keyword?: string;
    status?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ data: Enrollment[]; meta: { page: number; limit: number; total: number; totalPages: number } }>;

  findAllByInstructorId(options: {
    instructorId: number;
    page: number;
    limit: number;
    keyword?: string;
    status?: number;
    courseId?: number;
  }): Promise<{ data: Enrollment[]; meta: { page: number; limit: number; total: number; totalPages: number } }>;

  findById(id: number): Promise<Enrollment | null>;

  findByUserAndCourse(userId: number, courseId: number): Promise<Enrollment | null>;

  findByUser(
    userId: number,
    options?: {
      page?: number;
      limit?: number;
      keyword?: string;
      status?: number;
      completion?: 'in-progress' | 'completed';
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ): Promise<{ data: Enrollment[]; total: number }>;

  create(enrollment: Enrollment): Promise<Enrollment>;

  existsActiveByUserAndCourse(userId: number, courseId: number): Promise<boolean>;

  existsActiveByUserAndCourseSlug(userId: number, courseSlug: string): Promise<boolean>;
}
