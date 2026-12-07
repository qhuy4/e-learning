import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { QueryBus, CommandBus } from '@nestjs/cqrs';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { Role } from '@/common/enum/role.enum';
import { CourseOwnershipGuard, RequireCourseOwnership } from '@/common/guards/course-ownership.guard';

import { GetInstructorCoursesQuery } from '@/modules/courses/application/query/get-instructor-courses.query';
import { GetCourseByIdQuery } from '@/modules/courses/application/query/get-course-by-id.query';
import { CreateCourseCommand } from '@/modules/courses/application/command/create-course.command';
import { UpdateCourseCommand } from '@/modules/courses/application/command/update-course.command';
import { DeleteCourseCommand } from '@/modules/courses/application/command/delete-course.command';
import { CloneCourseCommand } from '@/modules/courses/application/command/clone-course.command';
import { CancelReviewCourseCommand } from '@/modules/courses/application/command/cancel-review-course.command';

import { CreateCourseDto } from '@/modules/courses/presentation/dto/create-course.dto';
import { UpdateCourseDto } from '@/modules/courses/presentation/dto/update-course.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.INSTRUCTOR)
@Controller('instructor/courses')
export class InstructorCoursesController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  @Get()
  async findAll(
    @CurrentUser('id') instructorId: number,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('level') level?: number,
    @Query('keyword') keyword?: string,
    @Query('status') status?: number,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    return this.queryBus.execute(
      new GetInstructorCoursesQuery(
        instructorId,
        page ?? 1,
        limit ?? 10,
        level,
        keyword,
        status,
        sortBy,
        sortOrder,
      ),
    );
  }

  @Get(':id')
  @UseGuards(CourseOwnershipGuard)
  @RequireCourseOwnership('course')
  async findOne(
    @CurrentUser('id') instructorId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.queryBus.execute(new GetCourseByIdQuery(id.toString()));
  }

  @Post()
  @UseInterceptors(FileInterceptor('thumbnail'))
  async create(
    @CurrentUser('id') instructorId: number,
    @Body() dto: CreateCourseDto,
    @UploadedFile() thumbnail?: Express.Multer.File,
  ) {
    return this.commandBus.execute(
      new CreateCourseCommand(
        instructorId,
        dto.title,
        dto.description,
        thumbnail,
        dto.level,
        dto.price,
        dto.parentId,
        dto.categories,
        dto.cefrLevelStart,
        dto.cefrLevelEnd,
        dto.skillCodes,
        dto.benefits,
      ),
    );
  }

  @Patch(':id')
  @UseGuards(CourseOwnershipGuard)
  @RequireCourseOwnership('course')
  @UseInterceptors(FileInterceptor('thumbnail'))
  async update(
    @CurrentUser('id') instructorId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCourseDto,
    @UploadedFile() thumbnail?: Express.Multer.File,
  ) {
    const rawStatus = (dto as any).status;
    const status =
      dto.status ?? (rawStatus != null ? Number(rawStatus) : undefined);

    return this.commandBus.execute(
      new UpdateCourseCommand(id, {
        title: dto.title,
        description: dto.description,
        thumbnailFile: thumbnail,
        level: dto.level,
        price: dto.price,
        status,
        parentId: dto.parentId,
        categories: dto.categories,
        cefrLevelStart: dto.cefrLevelStart,
        cefrLevelEnd: dto.cefrLevelEnd,
        skillCodes: dto.skillCodes,
        benefits: dto.benefits,
      }),
    );
  }

  @Post(':id/clone')
  async clone(
    @CurrentUser('id') instructorId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.commandBus.execute(new CloneCourseCommand(id, instructorId));
  }

  @Delete(':id')
  @UseGuards(CourseOwnershipGuard)
  @RequireCourseOwnership('course')
  async remove(
    @CurrentUser('id') instructorId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.commandBus.execute(new DeleteCourseCommand(id));
  }

  @Post(':id/cancel-review')
  @UseGuards(CourseOwnershipGuard)
  @RequireCourseOwnership('course')
  async cancelReview(
    @CurrentUser('id') instructorId: number,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<void> {
    return this.commandBus.execute(new CancelReviewCourseCommand(id));
  }
}
