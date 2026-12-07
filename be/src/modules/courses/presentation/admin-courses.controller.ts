import { ModerateCourseCommand } from '../application/command-handler/moderate-course.handler';
import {
  AdminCourseStatsDto,
  GetAdminCourseStatsQuery,
} from '../application/query-handler/get-admin-course-stats.handler';
import {
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Body,
  UseGuards,
  ParseEnumPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Role } from '@/common/enum/role.enum';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { PaginationDto } from '@/common/pagination/pagination.dto';
import {
  CourseRatingFilter,
  GetAdminCoursesQuery,
} from '@/modules/courses/application/query/get-admin-courses.query';
import { GetAdminCourseByIdQuery } from '@/modules/courses/application/query/get-admin-course-by-id.query';
import { ReviewCourseCommand } from '@/modules/courses/application/command/review-course.command';
import { UpdateLessonCommand } from '@/modules/lessons/application/command/update-lesson.command';

@Controller('admin/courses')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminCoursesController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  findAll(
    @Query() query: PaginationDto,
    @Query('keyword') keyword?: string,
    @Query('status') status?: number,
    @Query('instructorId') instructorId?: number,
    @Query('rating', new ParseEnumPipe(CourseRatingFilter, { optional: true }))
    rating?: CourseRatingFilter,
  ) {
    return this.queryBus.execute(
      new GetAdminCoursesQuery({
        page: query.page,
        limit: query.limit,
        keyword,
        status,
        instructorId,
        rating,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
      }),
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.queryBus.execute(new GetAdminCourseByIdQuery({ id }));
  }

  @Get(':id/statistics')
  statistics(@Param('id') id: string, @Query() filters: AdminCourseStatsDto) {
    return this.queryBus.execute(new GetAdminCourseStatsQuery(id, filters));
  }

  @Patch(':id/suspend')
  suspend(
    @Param('id') id: string,
    @CurrentUser('id') actorId: number,
    @Body('reason') reason: string,
  ) {
    return this.commandBus.execute(
      new ModerateCourseCommand(id, actorId, 'suspended', reason),
    );
  }

  @Patch(':id/restore')
  restore(
    @Param('id') id: string,
    @CurrentUser('id') actorId: number,
    @Body('reason') reason: string,
  ) {
    return this.commandBus.execute(
      new ModerateCourseCommand(id, actorId, 'restored', reason),
    );
  }

  @Patch(':id/review')
  review(
    @Param('id') id: string,
    @Body() body: { status: number; rejectReason?: string },
    @CurrentUser('id') reviewerId: number,
  ) {
    return this.commandBus.execute(
      new ReviewCourseCommand({
        id,
        status: body.status,
        rejectReason: body.rejectReason,
        reviewerId,
      }),
    );
  }

  @Patch('lessons/:lessonId/preview')
  togglePreview(
    @Param('lessonId') lessonId: string,
    @Body() body: { isPreview: boolean },
  ) {
    return this.commandBus.execute(
      new UpdateLessonCommand(Number(lessonId), {
        isPreview: body.isPreview,
      }),
    );
  }

  @Patch('lessons/:lessonId/status')
  toggleStatus(
    @Param('lessonId') lessonId: string,
    @Body() body: { status: number },
  ) {
    return this.commandBus.execute(
      new UpdateLessonCommand(Number(lessonId), {
        status: body.status,
      }),
    );
  }
}
