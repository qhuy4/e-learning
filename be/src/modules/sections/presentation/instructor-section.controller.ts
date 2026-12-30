import {
  Body,
  Controller,
  Delete,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { CommandBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CourseOwnershipGuard, RequireCourseContentWrite, RequireCourseOwnership } from '@/common/guards/course-ownership.guard';

import { CreateSectionDto } from '@/modules/sections/presentation/dto/create-section.dto';
import { UpdateSectionDto } from '@/modules/sections/presentation/dto/update-section.dto';

import { CreateSectionCommand } from '@/modules/sections/application/command/create-section.command';
import { UpdateSectionCommand } from '@/modules/sections/application/command/update-section.command';
import { DeleteSectionCommand } from '@/modules/sections/application/command/delete-section.command';
import { ReorderLessonsCommand } from '@/modules/lessons/application/command/reorder-lessons.command';
import { ReorderLessonsDto } from '@/modules/lessons/presentation/dto/reorder-lessons.dto';

@UseGuards(JwtAuthGuard, CourseOwnershipGuard)
@RequireCourseOwnership('course')
@Controller('instructor/courses/:courseId/sections')
export class InstructorSectionController {
  constructor(private readonly commandBus: CommandBus) {}

  @Post()
  @RequireCourseContentWrite()
  create(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Body() dto: CreateSectionDto,
  ) {
    return this.commandBus.execute(
      new CreateSectionCommand(
        courseId,
        dto.title,
        dto.description,
        dto.position,
        dto.isActive,
      ),
    );
  }

  @Patch(':id')
  @RequireCourseOwnership('section')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSectionDto) {
    return this.commandBus.execute(new UpdateSectionCommand(id, dto));
  }

  @Delete(':id')
  @RequireCourseOwnership('section')
  delete(@Param('id', ParseIntPipe) id: number) {
    return this.commandBus.execute(new DeleteSectionCommand(id));
  }

  @Patch(':id/lessons/order')
  @RequireCourseOwnership('section')
  reorderLessons(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Param('id', ParseIntPipe) sectionId: number,
    @Body() dto: ReorderLessonsDto,
  ) {
    return this.commandBus.execute(
      new ReorderLessonsCommand(courseId, sectionId, dto.lessonIds),
    );
  }
}
