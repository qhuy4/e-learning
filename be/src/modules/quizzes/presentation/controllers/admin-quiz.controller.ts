import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, ForbiddenException } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { CreateQuizCommand } from '../../application/command/create-quiz.command';
import { UpdateQuizCommand } from '../../application/command/update-quiz.command';
import { DeleteQuizCommand } from '../../application/command/delete-quiz.command';
import { GetQuizByIdQuery, QuizWithQuestions } from '../../application/query/get-quiz-by-id.query';
import { GetQuizListQuery } from '../../application/query/get-quiz-list.query';
import { CreateQuizDto } from '../dto/create-quiz.dto';
import { UpdateQuizDto } from '../dto/update-quiz.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { Role } from '@/common/enum/role.enum';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { Quiz } from '../../domain/entity/quiz.entity';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/quizzes')
export class AdminQuizController {
  constructor(private readonly commandBus: CommandBus, private readonly queryBus: QueryBus) {}

  @Post()
  async create(@Body() dto: CreateQuizDto, @CurrentUser('id') adminId: number) {
    return this.commandBus.execute<CreateQuizCommand, Quiz>(
      new CreateQuizCommand(dto, adminId.toString()),
    );
  }

  @Get()
  async findAll() {
    return this.queryBus.execute<GetQuizListQuery, Quiz[]>(
      new GetQuizListQuery(),
    );
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.queryBus.execute<GetQuizByIdQuery, QuizWithQuestions>(
      new GetQuizByIdQuery(id),
    );
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateQuizDto) {
    return this.commandBus.execute<UpdateQuizCommand, Quiz>(
      new UpdateQuizCommand(id, null, dto),
    );
  }

  @Post(':quizId/attach')
  attachToLesson() {
    throw new ForbiddenException('Quản trị viên chỉ được xem nội dung bài học.');
  }

  @Delete(':quizId/detach/:lessonId')
  detachFromLesson() {
    throw new ForbiddenException('Quản trị viên chỉ được xem nội dung bài học.');
  }

  @Delete(':id')
  async delete(@Param('id') id: string) {
    return this.commandBus.execute<DeleteQuizCommand, { success: boolean }>(
      new DeleteQuizCommand(id, null),
    );
  }
}
