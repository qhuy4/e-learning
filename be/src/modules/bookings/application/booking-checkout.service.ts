import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CommandBus } from '@nestjs/cqrs';
import { CheckoutTransaction } from '@/common/database/checkout-transaction';
import { EntityManager } from 'typeorm';
import { CreateBookingCommand } from '@/modules/bookings/application/command/create-booking.command';
import { BookingStatusEnum } from '@/modules/bookings/domain/enum/booking-status.enum';
import { BookingPaymentStatus } from '@/modules/bookings/domain/enum/booking-payment-status.enum';
import { BookingOrmEntity } from '@/modules/bookings/infrastructure/entity/booking.orm-entity';
import { BookingPaymentOrmEntity } from '@/modules/bookings/infrastructure/entity/booking-payment.orm-entity';
import { MeetingRoomRepositoryImpl } from '@/modules/meeting-room/infrastructure/repository/meeting-room.repository';
import { MeetingRoomStatus } from '@/modules/bookings/domain/enum/meeting-room-status.enum';
import type { VerifyCallbackOutput } from '@/modules/payments/domain/gateway/payment-gateway.interface';
import { VnpayService } from '@/modules/payments/infrastructure/gateway/vnpay/vnpay.service';
import { CouponRedemptionService } from '@/modules/coupons/application/coupon-redemption.service';
import { Coupon } from '@/modules/coupons/domain/entity/coupon.entity';
import { assertVnpayPaymentAmount } from '@/common/pricing/vnd-pricing';

function durationMinutes(startTime: string, endTime: string): number {
  const toMinutes = (value: string) => {
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
  };
  return toMinutes(endTime) - toMinutes(startTime);
}

@Injectable()
export class BookingCheckoutService {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly config: ConfigService,
    private readonly checkout: CheckoutTransaction,
    private readonly vnpay: VnpayService,
    private readonly meetingRooms: MeetingRoomRepositoryImpl,
    private readonly couponRedemption: CouponRedemptionService,
  ) {}

  async createCheckout(input: {
    studentId: number;
    instructorId: number;
    bookingDate: string;
    startTime: string;
    endTime: string;
    notes?: string;
    couponId?: number;
    couponCode?: string;
    idempotencyKey?: string;
  }) {
    const {
      studentId,
      instructorId,
      bookingDate,
      startTime,
      endTime,
      notes,
      couponId,
      couponCode,
      idempotencyKey,
    } = input;
    return this.checkout.run(async (manager) => {
      const result = await this.checkout.once(
        manager,
        'booking',
        studentId,
        idempotencyKey,
        [
          instructorId,
          bookingDate,
          startTime,
          endTime,
          notes ?? null,
          couponId ?? null,
          couponCode ?? null,
        ],
        () => this.create(manager, input),
      );
      const payment = await manager
        .getRepository(BookingPaymentOrmEntity)
        .findOneBy({ id: result.paymentId });
      if (!payment)
        throw new NotFoundException('Không tìm thấy phiên thanh toán.');
      const active =
        payment.status === BookingPaymentStatus.PENDING &&
        payment.checkoutExpiresAt &&
        payment.checkoutExpiresAt.getTime() > Date.now();
      if (active) assertVnpayPaymentAmount(Number(payment.amount));
      return {
        ...result,
        status: payment.status,
        paymentUrl:
          (active && payment.checkoutUrl) ||
          this.getBookingResultUrl(result.bookingId),
      };
    });
  }

  private async create(
    manager: EntityManager,
    input: Parameters<BookingCheckoutService['createCheckout']>[0],
  ) {
    const bookings = manager.getRepository(BookingOrmEntity);
    const payments = manager.getRepository(BookingPaymentOrmEntity);
    const booking = await this.commandBus.execute(
      new CreateBookingCommand(
        input.studentId,
        input.instructorId,
        input.bookingDate,
        input.startTime,
        input.endTime,
        input.notes,
      ),
    );

    const minutes = durationMinutes(input.startTime, input.endTime);
    let payableAmount = Number(booking.totalAmount);
    let couponDiscount = 0;
    let coupon: Coupon | null = null;

    if (input.couponId || input.couponCode) {
      await manager.query(
        'SELECT id FROM coupons WHERE id=$1 OR code=$2 FOR UPDATE',
        [input.couponId ?? null, input.couponCode?.trim() ?? null],
      );
      const validation = await this.couponRedemption.validate({
        userId: input.studentId,
        couponId: input.couponId,
        code: input.couponCode,
        amount: payableAmount,
        bookingMinutes: minutes,
      });
      coupon = validation.coupon;
      couponDiscount = validation.discountAmount;
      payableAmount = Math.max(0, payableAmount - couponDiscount);

      await bookings.update(booking.id, {
        coupon_id: coupon.id?.toString() ?? null,
        coupon_discount: couponDiscount,
      });
    }

    if (payableAmount === 0) {
      const payment = await payments.save(
        payments.create({
          bookingId: booking.id,
          amount: 0,
          currency: 'VND',
          gateway: 'INTERNAL',
          status: BookingPaymentStatus.PAID,
        }),
      );

      await bookings.update(booking.id, {
        status: BookingStatusEnum.CONFIRMED,
        payment_status: BookingPaymentStatus.PAID,
        payment_reference: String(payment.id),
      });
      if (Number(booking.totalAmount) > 0) {
        await this.recordBookingRevenue(
          manager,
          {
            id: booking.id,
            instructor_id: booking.instructorId,
            total_amount: booking.totalAmount,
          } as BookingOrmEntity,
          couponDiscount,
        );
      }
      await this.meetingRooms.create(
        {
          bookingId: booking.id,
          roomId: `booking-${booking.id}`,
          status: MeetingRoomStatus.WAITING,
        },
        manager,
      );
      if (coupon)
        await this.couponRedemption.recordUsage(
          coupon,
          input.studentId,
          booking.id,
          couponDiscount,
          manager,
        );
      return {
        bookingId: booking.id,
        paymentId: payment.id,
        amount: 0,
      };
    }

    assertVnpayPaymentAmount(payableAmount);
    const payment = await payments.save(
      payments.create({
        bookingId: booking.id,
        amount: payableAmount,
        currency: 'VND',
        status: BookingPaymentStatus.PENDING,
      }),
    );

    const issuedAt = new Date();
    const reference = `B${payment.id}`;
    const paymentUrl = await this.vnpay.createPaymentUrl({
      createdAt: issuedAt,
      orderId: payment.id,
      reference,
      amount: payableAmount,
      currency: payment.currency,
      description: `Thanh toan buoi hoc #${booking.id}`,
      returnUrl: this.getReturnUrl(),
    });

    const date = new URL(paymentUrl.paymentUrl).searchParams.get(
      'vnp_CreateDate',
    );
    if (!date)
      throw new Error('VNPay checkout URL is missing its creation date');
    await payments.update(payment.id, {
      transactionId: paymentUrl.transactionId,
      checkoutUrl: paymentUrl.paymentUrl,
      checkoutExpiresAt: new Date(issuedAt.getTime() + 15 * 60_000),
      vnpayReference: reference,
      vnpayCreatedDate: date,
      reconcileAfter: new Date(issuedAt.getTime() + 2 * 60_000),
    });
    await bookings.update(booking.id, {
      payment_reference: String(payment.id),
    });

    return {
      bookingId: booking.id,
      paymentId: payment.id,
      amount: Number(payment.amount),
    };
  }

  async processVnpayReturn(query: Record<string, string>) {
    const verification = await this.vnpay.verifyCallback({ query });
    const paymentId = verification.bookingPaymentId;
    if (
      !verification.verified ||
      !paymentId ||
      !Number.isSafeInteger(paymentId)
    ) {
      return undefined;
    }
    return this.checkout.run(async (manager) => {
      const payment = await manager
        .getRepository(BookingPaymentOrmEntity)
        .findOneBy({ id: paymentId, gateway: 'VNPAY' });
      if (
        !payment ||
        !this.matchesReference(payment, verification.rawResponse.vnp_TxnRef)
      ) {
        return undefined;
      }

      // Return, IPN and QueryDR must use the same settlement rules and locks.
      const outcome = await this.settleVnpay(paymentId, verification);
      if (outcome === 'not-found' || outcome === 'invalid-amount')
        return undefined;
      return payment.bookingId;
    });
  }

  async getCheckoutStatus(
    studentId: number,
    instructorId: number,
    idempotencyKey: string,
  ) {
    return this.checkout.run(async (manager) => {
      const [payment] = await manager.query(
        `SELECT b.id AS "bookingId", p.status,
                COALESCE(p.checkout_url IS NOT NULL AND p.checkout_expires_at > NOW(), false) AS "checkoutOpen"
         FROM checkout_requests r
         JOIN booking_payments p ON p.id = (r.response->>'paymentId')::int
         JOIN bookings b ON b.id = p.booking_id
         WHERE r.operation = 'booking' AND r.user_id = $1 AND r.request_key = $2
           AND b.student_id = $1 AND b.instructor_id = $3`,
        [studentId, idempotencyKey, instructorId],
      );
      return payment ? {
        bookingId: Number(payment.bookingId),
        status: Number(payment.status),
        checkoutOpen: Number(payment.status) === BookingPaymentStatus.PENDING && payment.checkoutOpen,
      } : null;
    });
  }

  async getPaymentStatus(studentId: number, bookingId: number) {
    return this.checkout.run(async (manager) => {
      const [payment] = await manager.query(
        `SELECT p.status, p.amount FROM booking_payments p
         JOIN bookings b ON b.id=p.booking_id WHERE b.id=$1 AND b.student_id=$2`,
        [bookingId, studentId],
      );
      if (!payment)
        throw new NotFoundException('Không tìm thấy thanh toán lịch hẹn.');
      return { status: Number(payment.status), amount: Number(payment.amount) };
    });
  }

  async settleVnpay(paymentId: number, verification: VerifyCallbackOutput) {
    return this.checkout.run(async (manager) => {
      const payment = await this.lockPayment(manager, paymentId);
      if (
        !verification.verified ||
        !payment?.booking ||
        !this.matchesReference(payment, verification.rawResponse.vnp_TxnRef)
      )
        return 'not-found';
      if (
        !payment.vnpayReference &&
        verification.rawResponse.vnp_OrderInfo !==
          `Thanh toan buoi hoc #${payment.bookingId}`
      )
        return 'conflict';
      if (
        Number(payment.amount) !== verification.amount ||
        verification.amount <= 0
      )
        return 'invalid-amount';

      const success = verification.status === 'success';
      if (payment.status === BookingPaymentStatus.PAID) {
        return success && payment.transactionId === verification.transactionId
          ? 'duplicate'
          : 'conflict';
      }
      if (payment.status !== BookingPaymentStatus.PENDING)
        return success ? 'conflict' : 'duplicate';
      if (payment.booking.status !== BookingStatusEnum.PENDING)
        return 'conflict';
      if (!success && verification.rawResponse.vnp_TransactionStatus !== '02')
        return 'conflict';
      if (success) {
        if (!verification.transactionId || verification.transactionId === '0')
          return 'conflict';
        await manager.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [`booking-vnpay:${verification.transactionId}`],
        );
        const [other] = await manager.query(
          `SELECT id FROM booking_payments WHERE gateway='VNPAY' AND status=$1
           AND transaction_id=$2 AND id<>$3`,
          [BookingPaymentStatus.PAID, verification.transactionId, payment.id],
        );
        if (other) return 'conflict';
      }
      const paymentRepo = manager.getRepository(BookingPaymentOrmEntity);
      const bookingRepo = manager.getRepository(BookingOrmEntity);
      await paymentRepo.update(payment.id, {
        status: success
          ? BookingPaymentStatus.PAID
          : BookingPaymentStatus.FAILED,
        transactionId: verification.transactionId || payment.transactionId,
        gatewayResponse: verification.rawResponse,
        reconcileAfter: null,
      });
      await bookingRepo.update(payment.bookingId, {
        status: success
          ? BookingStatusEnum.CONFIRMED
          : BookingStatusEnum.CANCELLED,
        payment_status: success
          ? BookingPaymentStatus.PAID
          : BookingPaymentStatus.FAILED,
      });
      if (success) {
        await this.recordBookingRevenue(
          manager,
          payment.booking,
          Number(payment.booking.coupon_discount ?? 0),
        );
        await this.meetingRooms.create(
          {
            bookingId: payment.bookingId,
            roomId: `booking-${payment.bookingId}`,
            status: MeetingRoomStatus.WAITING,
          },
          manager,
        );
      }
      return 'processed';
    });
  }

  async releaseUnpaid(paymentId: number) {
    return this.checkout.run(async (manager) => {
      const payment = await this.lockPayment(manager, paymentId);
      if (
        !payment ||
        payment.status !== BookingPaymentStatus.PENDING ||
        payment.booking.status !== BookingStatusEnum.PENDING ||
        !payment.reconcileAfter ||
        !payment.checkoutExpiresAt ||
        payment.checkoutExpiresAt.getTime() > Date.now() - 30 * 60_000
      )
        return;
      await manager.getRepository(BookingPaymentOrmEntity).update(payment.id, {
        status: BookingPaymentStatus.FAILED,
        reconcileAfter: null,
      });
      await manager.getRepository(BookingOrmEntity).update(payment.bookingId, {
        status: BookingStatusEnum.CANCELLED,
        payment_status: BookingPaymentStatus.FAILED,
      });
    });
  }

  private async lockPayment(manager: EntityManager, paymentId: number) {
    const [target] = await manager.query(
      `SELECT b.id FROM bookings b JOIN booking_payments p ON p.booking_id=b.id
       WHERE p.id=$1 FOR UPDATE OF b`,
      [paymentId],
    );
    if (!target) return null;
    await manager.query(
      'SELECT id FROM booking_payments WHERE id=$1 FOR UPDATE',
      [paymentId],
    );
    return manager.getRepository(BookingPaymentOrmEntity).findOne({
      where: { id: paymentId, gateway: 'VNPAY' },
      relations: { booking: true },
    });
  }

  private matchesReference(
    payment: BookingPaymentOrmEntity,
    reference?: string,
  ) {
    return reference === (payment.vnpayReference ?? String(payment.id));
  }

  private getReturnUrl(): string | undefined {
    const explicit = this.config.get<string>('VNP_BOOKING_RETURN_URL');
    if (explicit) return explicit;

    const defaultUrl = this.config.get<string>('VNP_RETURN_URL');
    return defaultUrl?.replace(
      '/payments/webhook/vnpay',
      '/bookings/payment/vnpay',
    );
  }

  private getBookingResultUrl(bookingId: number): string {
    const clientUrl = this.config.get<string>(
      'CLIENT_URL',
      'http://localhost:5173',
    );
    return `${clientUrl.replace(/\/$/, '')}/payment/result?type=booking&bookingId=${bookingId}`;
  }

  private async recordBookingRevenue(
    manager: EntityManager,
    booking: BookingOrmEntity,
    couponDiscount = 0,
  ): Promise<void> {
    await manager.query(
      `WITH profile AS (
         SELECT user_id, revenue_share_pct
         FROM instructor_profiles
         WHERE user_id = $2
         FOR UPDATE
       ), inserted AS (
         INSERT INTO revenue_splits (
           booking_id, order_item_id, instructor_id, course_id,
           gross_amount, platform_fee_pct, platform_fee_amount,
           instructor_share_pct, instructor_amount, coupon_discount,
           payout_status, created_at, updated_at
         )
         SELECT
           $1, NULL, user_id, NULL, $3,
           100 - revenue_share_pct,
           ROUND($3 * (100 - revenue_share_pct) / 100),
           revenue_share_pct,
           $3 - ROUND($3 * (100 - revenue_share_pct) / 100),
           $4, 'pending', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
         FROM profile
         ON CONFLICT (booking_id) WHERE booking_id IS NOT NULL DO NOTHING
         RETURNING instructor_id, instructor_amount
       )
       UPDATE instructor_profiles p
       SET total_earned = p.total_earned + i.instructor_amount,
           pending_payout = p.pending_payout + i.instructor_amount,
           updated_at = CURRENT_TIMESTAMP
       FROM inserted i
       WHERE p.user_id = i.instructor_id`,
      [
        booking.id,
        booking.instructor_id,
        Number(booking.total_amount),
        couponDiscount,
      ],
    );
  }
}
