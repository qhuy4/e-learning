import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { SectionOrmEntity } from '@/modules/sections/infrastructure/entity/section.orm-entity';
import { LessonOrmEntity } from '@/modules/lessons/infrastructure/entity/lesson.orm-entity';
import { LessonMaterialOrmEntity } from '@/modules/lessons/infrastructure/entity/lesson-material.orm-entity';

type CourseScope = 'course' | 'section' | 'lesson' | 'material';
const COURSE_SCOPE = 'course-ownership-scope';
export const RequireCourseOwnership = (scope: CourseScope) => SetMetadata(COURSE_SCOPE, scope);
const COURSE_CONTENT_WRITE = 'course-content-write';
export const RequireCourseContentWrite = () => SetMetadata(COURSE_CONTENT_WRITE, true);

@Injectable()
export class CourseOwnershipGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly dataSource: DataSource) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const scope = this.reflector.getAllAndOverride<CourseScope>(COURSE_SCOPE, [context.getHandler(), context.getClass()]);
    const request = context.switchToHttp().getRequest<{
      user?: { id: number; role: UserRole };
      params: Record<string, string>;
      method: string;
    }>();
    const user = request.user;
    if (!scope || !user || !Number.isSafeInteger(Number(user.id)) || Number(user.id) <= 0 ||
        ![UserRole.ADMIN, UserRole.INSTRUCTOR].includes(Number(user.role))) {
      throw new ForbiddenException('Bạn không có quyền quản lý khóa học.');
    }

    const writesContent = this.reflector.get<boolean>(COURSE_CONTENT_WRITE, context.getHandler())
      || (scope !== 'course' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method));
    if (Number(user.role) === UserRole.ADMIN && writesContent) {
      throw new ForbiddenException('Quản trị viên chỉ được xem nội dung bài học.');
    }

    const params = request.params;
    let courseId = params.courseId;
    let sectionId = params.sectionId;
    let lessonId = params.lessonId;

    if (scope === 'material') {
      if (!params.id || !/^[1-9]\d*$/.test(String(params.id))) throw new NotFoundException('Không tìm thấy tài liệu.');
      const material = await this.dataSource.getRepository(LessonMaterialOrmEntity).findOne({ where: { id: params.id } });
      if (!material) throw new NotFoundException('Không tìm thấy tài liệu.');
      lessonId = material.lessonId;
    } else if (scope === 'lesson') {
      lessonId = lessonId ?? params.id;
    } else if (scope === 'section') {
      sectionId = sectionId ?? params.id;
    } else {
      courseId = courseId ?? params.id;
    }

    if (scope === 'lesson' || scope === 'material') {
      if (!lessonId || !/^[1-9]\d*$/.test(String(lessonId))) throw new NotFoundException('Không tìm thấy bài học.');
      const lesson = await this.dataSource.getRepository(LessonOrmEntity).findOne({ where: { id: lessonId } });
      if (!lesson || (sectionId && String(lesson.sectionId) !== String(sectionId))) {
        throw new NotFoundException('Không tìm thấy bài học trong chương này.');
      }
      sectionId = String(lesson.sectionId);
    }
    if (scope === 'section' || scope === 'lesson' || scope === 'material') {
      if (!sectionId || !/^[1-9]\d*$/.test(String(sectionId))) throw new NotFoundException('Không tìm thấy chương.');
      const section = await this.dataSource.getRepository(SectionOrmEntity).findOne({ where: { id: sectionId } });
      if (!section || (courseId && String(section.courseId) !== String(courseId))) {
        throw new NotFoundException('Không tìm thấy chương trong khóa học này.');
      }
      courseId = String(section.courseId);
    }
    if (!courseId || !/^[1-9]\d*$/.test(String(courseId))) throw new NotFoundException('Không tìm thấy khóa học.');
    const course = await this.dataSource.getRepository(CourseOrmEntity).findOne({ where: { id: String(courseId) } });
    if (!course) throw new NotFoundException('Không tìm thấy khóa học.');
    if (Number(user.role) !== UserRole.ADMIN && String(course.instructorId) !== String(user.id)) {
      throw new ForbiddenException('Bạn chỉ có thể quản lý khóa học của mình.');
    }
    return true;
  }
}
