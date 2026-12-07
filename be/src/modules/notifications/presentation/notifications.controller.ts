import {
  Controller,
  Get,
  Delete,
  Patch,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { NotificationRepository } from '@/modules/notifications/infrastructure/repository/notification.repository';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly repository: NotificationRepository) {}

  @Get()
  async list(
    @CurrentUser('id') userId: number,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('type') type?: string,
    @Query('isRead') isRead?: string,
    @Query('keyword') keyword?: string,
  ) {
    return this.repository.findForUser(userId, {
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
      type,
      isRead: isRead !== undefined ? isRead === 'true' : undefined,
      keyword,
    });
  }

  @Get('unread-count')
  async unreadCount(@CurrentUser('id') userId: number) {
    return this.repository.unreadCountForUser(userId);
  }

  @Get(':id')
  async detail(
    @CurrentUser('id') userId: number,
    @Param('id') id: string,
  ) {
    const n = await this.repository.findByIdForUser(id, userId);
    if (!n) throw new AppException(ErrorCode.NOTIFICATION_NOT_FOUND, 404);
    return n;
  }

  @Patch(':id/read')
  async markRead(
    @CurrentUser('id') userId: number,
    @Param('id') id: string,
  ) {
    const result = await this.repository.markAsReadForUser(id, userId);
    if (!result) throw new AppException(ErrorCode.NOTIFICATION_NOT_FOUND, 404);
    return result;
  }

  @Patch('read-all')
  async markAllRead(@CurrentUser('id') userId: number) {
    return this.repository.markAllAsReadForUser(userId);
  }

  @Delete(':id')
  async remove(
    @CurrentUser('id') userId: number,
    @Param('id') id: string,
  ) {
    const result = await this.repository.removeForUser(id, userId);
    if (!result) throw new AppException(ErrorCode.NOTIFICATION_NOT_FOUND, 404);
    return result;
  }
}
