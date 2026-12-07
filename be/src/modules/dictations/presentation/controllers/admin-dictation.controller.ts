import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { Role } from '@/common/enum/role.enum';
import { GetAllDictationsQuery } from '../../application/query/get-all-dictations.query';
import { GetDictationByIdQuery } from '../../application/query/get-dictation-by-id.query';
import { CreateDictationCommand } from '../../application/command/create-dictation.command';
import { UpdateDictationCommand } from '../../application/command/update-dictation.command';
import { DeleteDictationCommand } from '../../application/command/delete-dictation.command';
import { CurrentUser } from '@/common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/dictations')
export class AdminDictationController {
  constructor(private readonly commandBus: CommandBus, private readonly queryBus: QueryBus) {}

  @Get()
  async getAll() {
    return this.queryBus.execute(new GetAllDictationsQuery());
  }

  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.queryBus.execute(new GetDictationByIdQuery(id));
  }

  @Post()
  @UseInterceptors(FileInterceptor('audio'))
  async create(
    @Body() dto: any,
    @CurrentUser('id') adminId: number,
    @UploadedFile() audio?: Express.Multer.File,
  ) {
    const parsedDto = typeof dto.data === 'string' ? JSON.parse(dto.data) : dto;
    return this.commandBus.execute(new CreateDictationCommand(parsedDto, adminId.toString(), audio));
  }

  @Put(':id')
  @UseInterceptors(FileInterceptor('audio'))
  async update(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser('id') adminId: number,
    @UploadedFile() audio?: Express.Multer.File,
  ) {
    const parsedDto = typeof dto.data === 'string' ? JSON.parse(dto.data) : dto;
    return this.commandBus.execute(new UpdateDictationCommand(id, adminId.toString(), parsedDto, audio, true));
  }

  @Delete(':id')
  async delete(@Param('id') id: string, @CurrentUser('id') adminId: number) {
    return this.commandBus.execute(new DeleteDictationCommand(id, adminId.toString(), true));
  }
}
