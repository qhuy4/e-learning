import { Injectable, Logger } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { Interval } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { CheckoutTransaction } from '@/common/database/checkout-transaction';
import { VnpayService } from '../infrastructure/gateway/vnpay/vnpay.service';
import { ProcessPaymentCallbackCommand } from './command/process-payment-callback.command';
import { PaymentGateway } from '../domain/enum/payment-gateway.enum';
import type { SettlementResult } from './command-handler/process-payment-callback.handler';

@Injectable()
export class VnpayReconciliationService {
  private readonly logger = new Logger(VnpayReconciliationService.name);
  private running = false;

  constructor(
    private readonly dataSource: DataSource,
    private readonly vnpay: VnpayService,
    private readonly commands: CommandBus,
    private readonly checkout: CheckoutTransaction,
  ) {}

  @Interval(60_000)
  async reconcileDuePayments() {
    if (this.running) return;
    this.running = true;
    try {
      // Claim rows across replicas. A crash leaves them eligible after the retry delay.
      const rows: {
        id: string;
        orderId: string;
        reference: string;
        createdDate: string;
      }[] = await this.dataSource.query(
        `WITH due AS (
           SELECT id FROM payments WHERE reconcile_after <= NOW()
           ORDER BY reconcile_after, id LIMIT 10 FOR UPDATE SKIP LOCKED
         ), claimed AS (
           UPDATE payments p SET reconcile_after=NOW()+CASE
             WHEN p.created_at < NOW()-INTERVAL '1 day' THEN INTERVAL '12 hours'
             ELSE INTERVAL '5 minutes' END
           FROM due WHERE p.id=due.id
           RETURNING p.id, p.order_id AS "orderId", COALESCE(p.vnpay_reference, p.order_id::text) AS reference,
             p.vnpay_created_date AS "createdDate"
         ) SELECT * FROM claimed`,
      );
      await Promise.all(
        rows.map(async (row) => {
          try {
            const result = await this.vnpay.queryTransaction(
              row.reference,
              row.createdDate,
            );
            if (result === 'not-found') {
              // A signed "not found" can unblock a new attempt after the link and a grace period expire.
              await this.checkout.run(async (manager) => {
                await manager.query(
                  'SELECT id FROM orders WHERE id=$1 FOR UPDATE',
                  [row.orderId],
                );
                await manager.query(
                  `UPDATE payments SET status='4', reconcile_after=NULL, updated_at=NOW()
                 WHERE id=$1 AND status IN ('1','2') AND checkout_expires_at <= NOW()-INTERVAL '30 minutes'
                   AND reconcile_after IS NOT NULL`,
                  [row.id],
                );
              });
              return;
            }
            if (!result) return;
            const settlement: SettlementResult = await this.commands.execute(
              new ProcessPaymentCallbackCommand({
                ...result,
                paymentId: Number(row.id),
                gateway: PaymentGateway.VNPAY,
              }),
            );
            if (
              settlement.outcome !== 'processed' &&
              settlement.outcome !== 'duplicate'
            ) {
              this.logger.warn(
                `VNPay payment ${row.id} reconciliation: ${settlement.outcome}`,
              );
            }
          } catch (error) {
            this.logger.warn(
              `VNPay payment ${row.id} will be retried: ${error instanceof Error ? error.message : 'unknown error'}`,
            );
          }
        }),
      );
    } catch (error) {
      this.logger.error(
        'Cannot schedule VNPay reconciliation',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.running = false;
    }
  }
}
