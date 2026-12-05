import { PaymentGateway } from '@/modules/payments/domain/enum/payment-gateway.enum';

export class ProcessPaymentCommand {
  constructor(
    public readonly data: {
      orderId: number;
      userId: number;
      idempotencyKey?: string;
      gateway: PaymentGateway;
      description?: string;
    },
  ) {}
}
