export class PaymentCancelledEvent {
  constructor(
    public readonly userId: number,
    public readonly orderId: number,
    public readonly paymentId: number,
    public readonly amount: number,
    public readonly currency: string,
  ) {}
}
