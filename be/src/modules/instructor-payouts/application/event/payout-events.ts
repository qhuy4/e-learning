export class PayoutCreatedEvent {
  constructor(
    public readonly payoutId: number,
    public readonly instructorId: number,
    public readonly amount: number,
    public readonly currency: string,
  ) {}
}

export class PayoutStatusChangedEvent {
  constructor(
    public readonly payoutId: number,
    public readonly instructorId: number,
    public readonly newStatus: number,
    public readonly note: string | null,
  ) {}
}
