export class PaymentSucceededEvent {
  constructor(
    public readonly userId: number,
    public readonly orderId: number,
    public readonly amount: number,
    public readonly currency: string,
  ) {}
}
