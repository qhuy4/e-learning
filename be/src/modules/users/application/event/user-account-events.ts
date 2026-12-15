export class UserBlockedEvent {
  constructor(
    public readonly userId: number,
    public readonly reason: string | null,
  ) {}
}

export class UserUnblockedEvent {
  constructor(public readonly userId: number) {}
}
