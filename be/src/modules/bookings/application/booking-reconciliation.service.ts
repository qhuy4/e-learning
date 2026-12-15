import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { VnpayService } from '@/modules/payments/infrastructure/gateway/vnpay/vnpay.service';
import { BookingCheckoutService } from './booking-checkout.service';

@Injectable()
export class BookingReconciliationService {
  private readonly logger = new Logger(BookingReconciliationService.name);
  private running = false;

  constructor(
    private readonly dataSource: DataSource,
    private readonly vnpay: VnpayService,
    private readonly checkout: BookingCheckoutService,
  ) {}

  @Interval(60_000)
  async reconcileDuePayments() {
    if (this.running) return;
    this.running = true;
    try {
      const payments: { id: number; reference: string; createdDate: string }[] =
        await this.dataSource.query(
          `WITH due AS (
           SELECT id FROM booking_payments WHERE reconcile_after <= NOW()
           ORDER BY reconcile_after, id LIMIT 10 FOR UPDATE SKIP LOCKED
         ), claimed AS (
           UPDATE booking_payments p SET reconcile_after=NOW()+CASE
             WHEN p.created_at < NOW()-INTERVAL '1 day' THEN INTERVAL '12 hours'
             ELSE INTERVAL '5 minutes' END
           FROM due WHERE p.id=due.id
           RETURNING p.id, COALESCE(p.vnpay_reference,p.id::text) AS reference,
             p.vnpay_created_date AS "createdDate"
         ) SELECT * FROM claimed`,
        );
      await Promise.all(
        payments.map(async ({ id, reference, createdDate }) => {
          try {
            const result = await this.vnpay.queryTransaction(
              reference,
              createdDate,
            );
            if (result === 'not-found') await this.checkout.releaseUnpaid(id);
            else if (result) {
              const outcome = await this.checkout.settleVnpay(id, result);
              if (outcome !== 'processed' && outcome !== 'duplicate') {
                this.logger.warn(
                  `Booking payment ${id} reconciliation: ${outcome}`,
                );
              }
            }
          } catch (error) {
            this.logger.warn(
              `Booking payment ${id} will be retried: ${error instanceof Error ? error.message : 'unknown error'}`,
            );
          }
        }),
      );
    } catch (error) {
      this.logger.error(
        'Cannot schedule booking reconciliation',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.running = false;
    }
  }
}
