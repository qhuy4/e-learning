export class AchievementAwardedEvent {
  constructor(
    public readonly userId: number,
    public readonly achievementId: number,
    public readonly achievementName: string,
    public readonly achievementDescription: string | null,
    public readonly iconUrl: string | null,
  ) {}
}
