import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import {
  NotificationRepository,
  CreateNotificationInput,
} from '@/modules/notifications/infrastructure/repository/notification.repository';
import { NotificationsGateway } from '@/modules/notifications/presentation/notifications.gateway';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly repository: NotificationRepository,
    private readonly gateway: NotificationsGateway,
    @InjectRepository(UserOrmEntity)
    private readonly userRepository: Repository<UserOrmEntity>,
  ) {}

  /**
   * Tạo 1 notification cho 1 user và push realtime qua WebSocket.
   * Không throw: lỗi DB/socket chỉ log, không phá luồng nghiệp vụ gốc.
   */
  async notify(
    input: CreateNotificationInput,
  ): Promise<{ id: string; userId: number } | null> {
    try {
      const entity = await this.repository.create(input);
      this.gateway.pushToUser(input.userId, {
        event: 'notification.created',
        payload: {
          id: entity.id,
          type: entity.type,
          title: entity.title,
          body: entity.body,
          data: entity.data,
          actionUrl: entity.actionUrl,
          entityType: entity.entityType,
          entityId: entity.entityId,
          createdAt: entity.createdAt,
          isRead: entity.isRead,
        },
      });
      return { id: entity.id, userId: input.userId };
    } catch (err) {
      this.logger.error(
        `notify failed (type=${input.type}, user=${input.userId}): ${(err as Error).message}`,
      );
      return null;
    }
  }

  /**
   * Tạo notification cho nhiều user (broadcast tới danh sách user id).
   * Ví dụ: gửi cho mọi admin, mọi instructor của 1 course.
   */
  async notifyMany(
    userIds: number[],
    input: Omit<CreateNotificationInput, 'userId'>,
  ): Promise<number> {
    const uniqueIds = Array.from(new Set(userIds)).filter(Boolean);
    if (!uniqueIds.length) return 0;
    try {
      const inputs = uniqueIds.map((userId) => ({ ...input, userId }));
      const entities = await this.repository.createMany(inputs);
      for (const e of entities) {
        this.gateway.pushToUser(Number(e.notifiableId), {
          event: 'notification.created',
          payload: {
            id: e.id,
            type: e.type,
            title: e.title,
            body: e.body,
            data: e.data,
            actionUrl: e.actionUrl,
            entityType: e.entityType,
            entityId: e.entityId,
            createdAt: e.createdAt,
            isRead: e.isRead,
          },
        });
      }
      return entities.length;
    } catch (err) {
      this.logger.error(
        `notifyMany failed (type=${input.type}, count=${uniqueIds.length}): ${(err as Error).message}`,
      );
      return 0;
    }
  }

  async notifyAdmins(
    input: Omit<CreateNotificationInput, 'userId'>,
  ): Promise<number> {
    const admins = await this.userRepository.find({
      where: { role: UserRole.ADMIN },
      select: { id: true },
    });
    return this.notifyMany(
      admins.map((a) => Number(a.id)),
      input,
    );
  }

  async notifyInstructors(
    input: Omit<CreateNotificationInput, 'userId'>,
  ): Promise<number> {
    const list = await this.userRepository.find({
      where: { role: UserRole.INSTRUCTOR },
      select: { id: true },
    });
    return this.notifyMany(
      list.map((u) => Number(u.id)),
      input,
    );
  }
}
