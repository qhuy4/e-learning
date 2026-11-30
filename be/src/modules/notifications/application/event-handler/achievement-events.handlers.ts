import { EventsHandler, IEventHandler } from '@nestjs/cqrs';
import { NotificationService } from '../notification.service';
import { NotificationType } from '../../domain/enum/notification-type.enum';
import { AchievementAwardedEvent } from '@/modules/achievements/application/event/achievement-awarded.event';

@EventsHandler(AchievementAwardedEvent)
export class AchievementAwardedNotificationHandler {
  constructor(private readonly notifications: NotificationService) {}
  async handle(e: AchievementAwardedEvent): Promise<void> {
    await this.notifications.notify({
      userId: e.userId,
      type: NotificationType.ACHIEVEMENT_AWARDED,
      title: `🏆 Mở khoá thành tựu: ${e.achievementName}`,
      body: e.achievementDescription ?? 'Bạn vừa mở khoá một thành tựu mới.',
      actionUrl: null,
      entityType: 'achievement',
      entityId: e.achievementId,
      data: {
        achievementId: e.achievementId,
        achievementName: e.achievementName,
        iconUrl: e.iconUrl,
      },
    });
  }
}
