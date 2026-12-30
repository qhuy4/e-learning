import { DataSource } from 'typeorm';
import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  ParseIntPipe,
  UseGuards,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { JwtOptionalAuthGuard } from '@/common/guards/jwt-optional.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { GetCourseQuestionsQuery } from '@/modules/course-questions/application/query/get-course-questions.query';
import { GetAdminQuestionDetailQuery } from '@/modules/course-questions/application/query/get-admin-question-detail.query';
import { CreateQuestionCommand } from '@/modules/course-questions/application/command/create-question.command';
import { AnswerQuestionCommand } from '@/modules/course-questions/application/command/answer-question.command';
import { AcceptAnswerCommand } from '@/modules/course-questions/application/command/accept-answer.command';
import { AcceptAnswerResult } from '@/modules/course-questions/application/command/accept-answer.command';
import { AdminQuestionResponseMapper } from '@/modules/course-questions/presentation/mapper/admin-question-response.mapper';
import { CourseQuestionsPage } from '@/modules/course-questions/application/query/get-course-questions.query';
import { CreateQuestionResult } from '@/modules/course-questions/application/command/create-question.command';
import { AnswerQuestionResult } from '@/modules/course-questions/application/command/answer-question.command';
import { CourseQuestion } from '@/modules/course-questions/domain/entity/course-question.entity';
import { requireCourseQuestionAccess } from '../application/require-course-question-access';
import { isVisibleCourseQuestion } from '../domain/course-question-status';
import { CourseQuestionContentDto } from './dto/course-question-content.dto';
import { AcceptAnswerDto } from './dto/accept-answer.dto';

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
    await requireCourseQuestionAccess(this.db, courseId, userId);
    const result = await this.queryBus.execute<
      GetCourseQuestionsQuery,
      CourseQuestionsPage
    >(
      new GetCourseQuestionsQuery(courseId, {
        page: Math.min(100_000, Math.max(1, parseInt(page ?? '', 10) || 1)),
        limit: Math.min(50, Math.max(1, parseInt(limit ?? '', 10) || 10)),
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
    @Body() { content }: CourseQuestionContentDto,
  ) {
    await requireCourseQuestionAccess(this.db, courseId, userId);
    return this.commandBus.execute<CreateQuestionCommand, CreateQuestionResult>(
      new CreateQuestionCommand(courseId, userId, content),
    );
  }

  @Get('course-questions/:id')
  @UseGuards(JwtOptionalAuthGuard)
  async findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser('id') userId?: number) {
    const { question, instructorId } = await this.getVisibleQuestion(id, userId);
    const answers = (question.answers ?? [])
      .filter((answer) => answer.status === 1)
      .map((answer) => ({ ...answer, isInstructor: answer.userId === instructorId }));
    return {
      ...AdminQuestionResponseMapper.toResponse(question),
      courseId: question.courseId,
      userId: question.userId,
      answers,
      answerCount: answers.length,
    };
  }

  @Post('course-questions/:id/follow-ups')
  @UseGuards(JwtAuthGuard)
  async createFollowUp(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() { content }: CourseQuestionContentDto,
  ) {
    const { question } = await this.getVisibleQuestion(id, userId);
    if (question.userId !== Number(userId)) {
      throw new ForbiddenException('Chỉ người đặt câu hỏi mới có thể hỏi tiếp.');
    }
    return this.commandBus.execute<AnswerQuestionCommand, AnswerQuestionResult>(
      new AnswerQuestionCommand(id, userId, content),
    );
  }

  @Post('course-questions/:id/answers')
  @UseGuards(JwtAuthGuard)
  async createAnswer(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() { content }: CourseQuestionContentDto,
  ) {
    await this.getVisibleQuestion(id, userId);
    return this.commandBus.execute<AnswerQuestionCommand, AnswerQuestionResult>(
      new AnswerQuestionCommand(id, userId, content),
    );
  }

  @Patch('course-questions/:id/answers/:answerId/accept')
  @UseGuards(JwtAuthGuard)
  async acceptAnswer(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Param('answerId', ParseIntPipe) answerId: number,
    @Body() dto: AcceptAnswerDto,
  ) {
    await this.getVisibleQuestion(id, userId);
    return this.commandBus.execute<AcceptAnswerCommand, AcceptAnswerResult>(
      new AcceptAnswerCommand(id, answerId, userId, dto.accepted ?? true),
    );
  }

  private async getVisibleQuestion(id: number, userId?: number) {
    const question = await this.queryBus.execute<
      GetAdminQuestionDetailQuery,
      CourseQuestion
    >(new GetAdminQuestionDetailQuery({ id }));
    if (!isVisibleCourseQuestion(question.status)) {
      throw new NotFoundException('Không tìm thấy câu hỏi.');
    }
    const instructorId = await requireCourseQuestionAccess(this.db, question.courseId, userId);
    return { question, instructorId };
  }
}
