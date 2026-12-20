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
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { Role } from '@/common/enum/role.enum';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { NotificationRepository } from '@/modules/notifications/infrastructure/repository/notification.repository';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';

@Controller('admin/notifications')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminNotificationsController {
  constructor(private readonly notificationRepository: NotificationRepository) {}

  @Get()
  async findAll(
    @Query('page') page: string,
    @Query('limit') limit: string,
    @Query('type') type?: string,
    @Query('isRead') isRead?: string,
    @Query('keyword') keyword?: string,
    @Query('scope') scope?: string,
    @CurrentUser('id') adminId?: number,
  ) {
    // scope=mine -> chỉ notification của chính admin; mặc định = toàn hệ thống
    // (tab "Quản lý thông báo hệ thống"). FE hiện dùng endpoint user-scoped
    // cho "mine", tham số này để API nhất quán và an toàn khi gọi thẳng.
    return this.notificationRepository.findAll({
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 10,
      type,
      isRead: isRead !== undefined ? isRead === 'true' : undefined,
      keyword,
      recipientIds: scope === 'mine' && adminId ? [adminId] : undefined,
    });
  }

  @Get('unread-count')
  async unreadCount(
    @Query('scope') scope?: string,
    @CurrentUser('id') adminId?: number,
  ) {
    // Giống findAll: scope=mine -> đếm cho riêng admin, mặc định = cả hệ thống.
    return this.notificationRepository.countUnread(
      scope === 'mine' && adminId ? [adminId] : undefined,
    );
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const notification = await this.notificationRepository.findById(id);
    if (!notification) {
      throw new AppException(ErrorCode.NOTIFICATION_NOT_FOUND, 404);
    }
    return notification;
  }

  @Patch(':id/read')
  async markAsRead(@Param('id') id: string) {
    const result = await this.notificationRepository.markAsRead(id);
    if (!result) {
      throw new AppException(ErrorCode.NOTIFICATION_NOT_FOUND, 404);
    }
    return result;
  }

  @Patch('read-all')
  async markAllAsRead(@CurrentUser('id') adminId: number) {
    // Chỉ đánh dấu đã đọc cho CHÍNH admin đang đăng nhập. Không bao giờ
    // để trống phạm vi -> tránh UPDATE toàn bộ bảng notifications (B1).
    return this.notificationRepository.markAllAsRead([adminId]);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    const result = await this.notificationRepository.remove(id);
    if (!result) {
      throw new AppException(ErrorCode.NOTIFICATION_NOT_FOUND, 404);
    }
    return result;
  }
}
