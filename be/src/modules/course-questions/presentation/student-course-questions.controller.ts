import { requireSuspendedCourseAccess } from '@/modules/courses/application/require-course-visibility';
import { DataSource } from 'typeorm';
import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { JwtOptionalAuthGuard } from '@/common/guards/jwt-optional.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { GetCourseQuestionsQuery } from '@/modules/course-questions/application/query/get-course-questions.query';
import { GetAdminQuestionDetailQuery } from '@/modules/course-questions/application/query/get-admin-question-detail.query';
import { CreateQuestionCommand } from '@/modules/course-questions/application/command/create-question.command';
import { AnswerQuestionCommand } from '@/modules/course-questions/application/command/answer-question.command';
import { AdminQuestionResponseMapper } from '@/modules/course-questions/presentation/mapper/admin-question-response.mapper';
import { CourseQuestionsPage } from '@/modules/course-questions/application/query/get-course-questions.query';
import { CreateQuestionResult } from '@/modules/course-questions/application/command/create-question.command';
import { AnswerQuestionResult } from '@/modules/course-questions/application/command/answer-question.command';
import { CourseQuestion } from '@/modules/course-questions/domain/entity/course-question.entity';

@Controller()
export class StudentCourseQuestionsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly db: DataSource,
  ) {}

  @Get('courses/:courseId/questions')
  @UseGuards(JwtOptionalAuthGuard)
  async findCourseQuestions(
    @CurrentUser('id') userId: number | undefined,
    @Param('courseId', ParseIntPipe) courseId: number,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
  ) {
    await requireSuspendedCourseAccess(this.db, courseId, userId);
    const result = await this.queryBus.execute<
      GetCourseQuestionsQuery,
      CourseQuestionsPage
    >(
      new GetCourseQuestionsQuery(courseId, {
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 10,
        status: status !== undefined ? parseInt(status, 10) : undefined,
      }),
    );

    return {
      data: result.data.map((q) => ({
        id: q.id,
        content: q.content,
        status: q.status,
        lastActivityAt: q.lastActivityAt,
        createdAt: q.createdAt,
        user: q.user,
        answerCount: q.answerCount,
      })),
      meta: result.meta,
    };
  }

  @Post('courses/:courseId/questions')
  @UseGuards(JwtAuthGuard)
  async createQuestion(
    @CurrentUser('id') userId: number,
    @Param('courseId', ParseIntPipe) courseId: number,
    @Body('content') content: string,
  ) {
    return this.commandBus.execute<CreateQuestionCommand, CreateQuestionResult>(
      new CreateQuestionCommand(courseId, userId, content),
    );
  }

  @Get('course-questions/:id')
  @UseGuards(JwtOptionalAuthGuard)
  async findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser('id') userId?: number) {
    const question = await this.queryBus.execute<
      GetAdminQuestionDetailQuery,
      CourseQuestion
    >(new GetAdminQuestionDetailQuery({ id }));
    await requireSuspendedCourseAccess(this.db, question.courseId, userId);
    return AdminQuestionResponseMapper.toResponse(question);
  }

  @Post('course-questions/:id/answers')
  @UseGuards(JwtAuthGuard)
  async createAnswer(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body('content') content: string,
  ) {
    return this.commandBus.execute<AnswerQuestionCommand, AnswerQuestionResult>(
      new AnswerQuestionCommand(id, userId, content),
    );
  }
}
