import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserOrmEntity } from '@/modules/users/infrastructure/entity/user.orm.entity';
import { NotificationService } from '../notification.service';
import { NotificationMailService } from '../mail/notification-mail.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import {
  UserBlockedEvent,
  UserUnblockedEvent,
} from '@/modules/users/application/event/user-account-events';

@EventsHandler(UserBlockedEvent)
export class UserBlockedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: UserBlockedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.userId,
      type: NotificationType.USER_BLOCKED,
      title: 'Tài khoản bị tạm khoá',
      body: e.reason ? `Lý do: ${e.reason}` : 'Vui lòng liên hệ hỗ trợ.',
      actionUrl: `/profile`,
      entityType: 'user',
      entityId: e.userId,
      data: { reason: e.reason },
    });
  }
}

@EventsHandler(UserUnblockedEvent)
export class UserUnblockedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: UserUnblockedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.userId,
      type: NotificationType.USER_UNBLOCKED,
      title: 'Tài khoản đã được mở lại',
      body: 'Bạn có thể sử dụng tài khoản bình thường.',
      actionUrl: `/profile`,
      entityType: 'user',
      entityId: e.userId,
      data: {},
    });
  }
}

@EventsHandler(UserBlockedEvent)
export class UserBlockedMailHandler {
  constructor(
    private readonly mail: NotificationMailService,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
  ) {}
  async handle(e: UserBlockedEvent): Promise<void> {
    const u = await this.userRepo.findOne({ where: { id: e.userId } });
    if (!u?.email) return;
    await this.mail.sendUserBlocked({
      recipientEmail: u.email,
      recipientName: u.name,
      reason: e.reason,
    });
  }
}

@EventsHandler(UserUnblockedEvent)
export class UserUnblockedMailHandler {
  constructor(
    private readonly mail: NotificationMailService,
    @InjectRepository(UserOrmEntity)
    private readonly userRepo: Repository<UserOrmEntity>,
  ) {}
  async handle(e: UserUnblockedEvent): Promise<void> {
    const u = await this.userRepo.findOne({ where: { id: e.userId } });
    if (!u?.email) return;
    await this.mail.sendUserUnblocked({
      recipientEmail: u.email,
      recipientName: u.name,
    });
  }
}
