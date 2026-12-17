import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { CourseOwnershipGuard } from './course-ownership.guard';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { SectionOrmEntity } from '@/modules/sections/infrastructure/entity/section.orm-entity';
import { LessonOrmEntity } from '@/modules/lessons/infrastructure/entity/lesson.orm-entity';
import { LessonMaterialOrmEntity } from '@/modules/lessons/infrastructure/entity/lesson-material.orm-entity';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { InstructorCoursesController } from '@/modules/courses/presentation/instructor-courses.controller';
import { CoursesController } from '@/modules/courses/presentation/courses.controller';
import { InstructorSectionController } from '@/modules/sections/presentation/instructor-section.controller';
import { InstructorLessonController } from '@/modules/lessons/presentation/instructor-lesson.controller';

describe('CourseOwnershipGuard', () => {
  const repositories = new Map<unknown, { findOne: jest.Mock }>();
  let scope: string;
  const reflector = { getAllAndOverride: () => scope, get: () => false };
  const dataSource = { getRepository: (entity: unknown) => repositories.get(entity) };
  const guard = new CourseOwnershipGuard(reflector as never, dataSource as never);
  const context = (params: Record<string, string>, role: UserRole, id = 7) => ({
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => ({ user: { id, role }, params, method: "GET" }) }),
  }) as never;

  beforeEach(() => {
    repositories.clear();
    repositories.set(CourseOrmEntity, { findOne: jest.fn().mockResolvedValue({ id: '10', instructorId: '7' }) });
    repositories.set(SectionOrmEntity, { findOne: jest.fn().mockResolvedValue({ id: '20', courseId: '10' }) });
    repositories.set(LessonOrmEntity, { findOne: jest.fn().mockResolvedValue({ id: '30', sectionId: '20' }) });
    repositories.set(LessonMaterialOrmEntity, { findOne: jest.fn().mockResolvedValue({ id: '40', lessonId: '30' }) });
  });

  it('allows the owner and administrators but rejects another instructor and a student', async () => {
    scope = 'course';
    await expect(guard.canActivate(context({ id: '10' }, UserRole.INSTRUCTOR))).resolves.toBe(true);
    await expect(guard.canActivate(context({ id: '10' }, UserRole.ADMIN, 99))).resolves.toBe(true);
    await expect(guard.canActivate(context({ id: '10' }, UserRole.INSTRUCTOR, 99))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(guard.canActivate(context({ id: '10' }, UserRole.STUDENT))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('checks that the section belongs to the course in the URL', async () => {
    scope = 'section';
    await expect(guard.canActivate(context({ courseId: '11', id: '20' }, UserRole.INSTRUCTOR))).rejects.toBeInstanceOf(NotFoundException);
    await expect(guard.canActivate(context({ courseId: '10', id: '20' }, UserRole.INSTRUCTOR))).resolves.toBe(true);
  });

  it('checks the lesson section and resolves material ownership', async () => {
    scope = 'lesson';
    await expect(guard.canActivate(context({ sectionId: '21', id: '30' }, UserRole.INSTRUCTOR))).rejects.toBeInstanceOf(NotFoundException);
    await expect(guard.canActivate(context({ sectionId: '20', id: '30' }, UserRole.INSTRUCTOR))).resolves.toBe(true);
    scope = 'material';
    await expect(guard.canActivate(context({ id: '40' }, UserRole.INSTRUCTOR, 99))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(guard.canActivate(context({ id: '40' }, UserRole.INSTRUCTOR))).resolves.toBe(true);
  });

  it('does not query an unspecified resource as an unrestricted lookup', async () => {
    scope = 'lesson';
    await expect(guard.canActivate(context({}, UserRole.INSTRUCTOR))).rejects.toBeInstanceOf(NotFoundException);
    expect(repositories.get(LessonOrmEntity)?.findOne).not.toHaveBeenCalled();
  });

  it('is applied to course routes and nested section and lesson controllers', () => {
    for (const method of ['findOne', 'update', 'remove', 'cancelReview'] as const) {
      expect(Reflect.getMetadata(GUARDS_METADATA, InstructorCoursesController.prototype[method])).toContain(CourseOwnershipGuard);
    }
    for (const method of ['findById', 'update', 'remove', 'cancelReview'] as const) {
      expect(Reflect.getMetadata(GUARDS_METADATA, CoursesController.prototype[method])).toContain(CourseOwnershipGuard);
    }
    expect(Reflect.getMetadata(GUARDS_METADATA, InstructorSectionController)).toContain(CourseOwnershipGuard);
    expect(Reflect.getMetadata(GUARDS_METADATA, InstructorLessonController)).toContain(CourseOwnershipGuard);
  });
});
