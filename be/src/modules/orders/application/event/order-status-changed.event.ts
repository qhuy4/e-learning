export class OrderStatusChangedEvent {
  constructor(
    public readonly userId: number,
    public readonly orderId: number,
    public readonly fromStatus: number,
    public readonly toStatus: number,
    public readonly amount: number,
    public readonly currency: string,
  ) {}
}
