import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  ILessonRepository,
  LESSON_REPOSITORY,
} from '@/modules/lessons/domain/repository/lesson.repository';
import { ReorderLessonsCommand } from '../command/reorder-lessons.command';

@CommandHandler(ReorderLessonsCommand)
export class ReorderLessonsHandler implements ICommandHandler<ReorderLessonsCommand> {
  constructor(
    @Inject(LESSON_REPOSITORY)
    private readonly lessons: ILessonRepository,
  ) {}

  execute({ courseId, sectionId, lessonIds }: ReorderLessonsCommand) {
    return this.lessons.reorder(courseId, sectionId, lessonIds);
  }
}
