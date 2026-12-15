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
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { GetInstructorQuestionsQuery } from '@/modules/course-questions/application/query/get-instructor-questions.query';
import { GetAdminQuestionDetailQuery } from '@/modules/course-questions/application/query/get-admin-question-detail.query';
import { AnswerQuestionCommand } from '@/modules/course-questions/application/command/answer-question.command';
import { UpdateQuestionStatusCommand } from '@/modules/course-questions/application/command/update-question-status.command';
import { AdminQuestionResponseMapper } from '@/modules/course-questions/presentation/mapper/admin-question-response.mapper';
import { InstructorQuestionsPage } from '@/modules/course-questions/application/query/get-instructor-questions.query';
import { AnswerQuestionResult } from '@/modules/course-questions/application/command/answer-question.command';
import { CourseQuestion } from '@/modules/course-questions/domain/entity/course-question.entity';
import { requireCourseQuestionAccess } from '../application/require-course-question-access';
import { CourseQuestionStatus, isVisibleCourseQuestion } from '../domain/course-question-status';
import { CourseQuestionContentDto } from './dto/course-question-content.dto';
import { UpdateStatusDto } from './dto/update-status.dto';

@UseGuards(JwtAuthGuard)
@Controller('instructor/course-questions')
export class InstructorCourseQuestionsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly db: DataSource,
  ) {}

  @Get()
  async findAll(
    @CurrentUser('id') instructorId: number,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('courseId') courseId?: string,
    @Query('status') status?: string,
    @Query('keyword') keyword?: string,
    @Query('answerState') answerState?: string,
  ) {
    const result = await this.queryBus.execute<
      GetInstructorQuestionsQuery,
      InstructorQuestionsPage
    >(
      new GetInstructorQuestionsQuery(instructorId, {
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 10,
        courseId: courseId ? parseInt(courseId, 10) : undefined,
        status: status !== undefined ? parseInt(status, 10) : undefined,
        keyword,
        answerState: answerState === 'answered' || answerState === 'unanswered'
          ? answerState
          : undefined,
      }),
    );

    return {
      data: result.data.map((q) => AdminQuestionResponseMapper.toResponse(q)),
      meta: result.meta,
    };
  }

  @Get(':id')
  async findOne(
    @CurrentUser('id') instructorId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const question = await this.getOwnedQuestion(id, instructorId);
    return AdminQuestionResponseMapper.toResponse(question);
  }

  @Post(':id/answers')
  async createAnswer(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() { content }: CourseQuestionContentDto,
  ) {
    await this.getOwnedQuestion(id, userId);
    return this.commandBus.execute<AnswerQuestionCommand, AnswerQuestionResult>(
      new AnswerQuestionCommand(id, userId, content),
    );
  }

  @Patch(':id/status')
  async updateStatus(
    @CurrentUser('id') instructorId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() { status }: UpdateStatusDto,
  ) {
    if (status !== CourseQuestionStatus.OPEN && status !== CourseQuestionStatus.CLOSED) {
      throw new BadRequestException('Trạng thái hỏi đáp không hợp lệ.');
    }
    const question = await this.getOwnedQuestion(id, instructorId);
    if (!isVisibleCourseQuestion(question.status)) {
      throw new ConflictException('Câu hỏi đang được quản trị viên ẩn.');
    }
    return this.commandBus.execute<UpdateQuestionStatusCommand, CourseQuestion>(
      new UpdateQuestionStatusCommand({ id, status, expectedStatus: question.status }),
    );
  }

  private async getOwnedQuestion(id: number, instructorId: number) {
    const question = await this.queryBus.execute<
      GetAdminQuestionDetailQuery,
      CourseQuestion
    >(new GetAdminQuestionDetailQuery({ id }));
    await requireCourseQuestionAccess(this.db, question.courseId, instructorId, true);
    return question;
  }
}
