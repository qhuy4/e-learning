import { createHmac, randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { readFileSync } from 'node:fs';
import { ConfigService } from '@nestjs/config';
import { DataSource, getMetadataArgsStorage } from 'typeorm';
import {
  CheckoutTransaction,
  checkoutRepository,
} from '@/common/database/checkout-transaction';
import { VnpayService } from '@/modules/payments/infrastructure/gateway/vnpay/vnpay.service';
import { MeetingRoomRepositoryImpl } from '@/modules/meeting-room/infrastructure/repository/meeting-room.repository';
import { BookingRepository } from '../infrastructure/repository/booking.repository';
import {
  lockBookingDay,
  lockBookingForManualChange,
} from '../infrastructure/repository/booking-slot';
import { BookingOrmEntity } from '../infrastructure/entity/booking.orm-entity';
import { MeetingRoomOrmEntity } from '../infrastructure/entity/meeting-room.orm-entity';
import { BookingCheckoutService } from './booking-checkout.service';
import { BookingReconciliationService } from './booking-reconciliation.service';
import { BookingPaymentCallbackController } from '../presentation/student-bookings.controller';

const connection = process.env.CHECKOUT_TEST_DATABASE_URL;
const local = process.env.CHECKOUT_TEST_LOCAL_DB === '1';

(connection || local ? describe : describe.skip)(
  'booking checkout on PostgreSQL',
  () => {
    const schema = 'booking_test_' + randomUUID().replace(/-/g, '');
    const db = new DataSource({
      type: 'postgres',
      ...(connection
        ? { url: connection }
        : {
            host: process.env.DB_HOST,
            port: Number(process.env.DB_PORT ?? 5432),
            username: process.env.DB_USERNAME,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_DATABASE,
          }),
      schema,
      extra: { options: '-c search_path=' + schema },
      entities: getMetadataArgsStorage().tables.map(
        (table) => table.target as new (...args: any[]) => any,
      ),
    });
    const checkout = new CheckoutTransaction(db);
    const config = new ConfigService(
      {
        VNP_TMN_CODE: 'TEST',
        VNP_HASH_SECRET: 'fixture-secret',
        VNP_URL: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
        VNP_RETURN_URL: 'http://localhost/payments/webhook/vnpay',
      },
    );
    const vnpay = new VnpayService(config);
    let service: BookingCheckoutService;
    let rooms: MeetingRoomRepositoryImpl;
    let bookingAmount = 160_000;
    const coupons = {
      validate: jest.fn(),
      recordUsage: jest.fn(),
    };
    const input = {
      studentId: 10,
      instructorId: 20,
      bookingDate: '2030-01-10',
      startTime: '09:00:00',
      endTime: '10:00:00',
      idempotencyKey: 'booking-test',
    };

    beforeAll(async () => {
      await db.initialize();
      await db.query('CREATE SCHEMA ' + schema);
      await db.query(`
      CREATE TABLE checkout_requests (
        operation text CHECK(operation IN ('order','payment')), user_id bigint,
        request_key varchar(128), fingerprint char(64), response jsonb,
        PRIMARY KEY(operation,user_id,request_key)
      );
      CREATE TABLE bookings (
        id bigserial PRIMARY KEY, student_id bigint NOT NULL, instructor_id bigint NOT NULL,
        booking_date date NOT NULL, start_time time NOT NULL, end_time time NOT NULL,
        notes text, status smallint DEFAULT 1, hourly_rate numeric DEFAULT 0,
        total_amount numeric DEFAULT 0, payment_status smallint DEFAULT 1,
        payment_reference varchar(64), coupon_id bigint, coupon_discount numeric DEFAULT 0,
        created_at timestamp DEFAULT now(), updated_at timestamp DEFAULT now()
      );
      CREATE TABLE coupons (id bigint PRIMARY KEY, code text);
      CREATE TABLE booking_payments (
        id bigserial PRIMARY KEY, booking_id bigint UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
        gateway varchar(24) DEFAULT 'VNPAY', status smallint DEFAULT 1, amount numeric,
        currency varchar(8) DEFAULT 'VND', transaction_id varchar(100), gateway_response jsonb,
        created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
      );
      CREATE TABLE meeting_rooms (
        id bigserial PRIMARY KEY, booking_id bigint UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
        room_id text UNIQUE, provider text DEFAULT 'internal', status text DEFAULT 'waiting',
        started_at timestamptz, ended_at timestamptz, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
      );
      CREATE TABLE instructor_profiles (
        user_id bigint PRIMARY KEY, revenue_share_pct numeric DEFAULT 70,
        total_earned numeric DEFAULT 0, pending_payout numeric DEFAULT 0, updated_at timestamptz
      );
      CREATE TABLE revenue_splits (
        booking_id bigint, order_item_id bigint, instructor_id bigint, course_id bigint,
        gross_amount numeric, platform_fee_pct numeric, platform_fee_amount numeric,
        instructor_share_pct numeric, instructor_amount numeric, coupon_discount numeric,
        payout_status text, created_at timestamptz, updated_at timestamptz
      );
      CREATE UNIQUE INDEX uq_booking_revenue ON revenue_splits(booking_id) WHERE booking_id IS NOT NULL;
      INSERT INTO instructor_profiles(user_id) VALUES (20);
    `);
      await db.query(
        readFileSync(
          'src/database/migrate/030_booking_checkout_idempotency.sql',
          'utf8',
        ),
      );
      const bookingRepo = db.getRepository(BookingOrmEntity);
      const bookings = new BookingRepository(bookingRepo);
      rooms = new MeetingRoomRepositoryImpl(
        db.getRepository(MeetingRoomOrmEntity),
      );
      const commands = {
        execute: (command) =>
          checkout.run(async (manager) => {
            await lockBookingDay(
              manager,
              command.instructorId,
              command.bookingDate,
            );
            if (
              await bookings.findOverlap(
                command.instructorId,
                command.bookingDate,
                command.startTime,
                command.endTime,
              )
            ) {
              throw new Error('slot occupied');
            }
            const saved = await checkoutRepository(bookingRepo).save({
              student_id: command.studentId,
              instructor_id: command.instructorId,
              booking_date: command.bookingDate,
              start_time: command.startTime,
              end_time: command.endTime,
              total_amount: bookingAmount,
            });
            return {
              id: Number(saved.id),
              instructorId: command.instructorId,
              totalAmount: bookingAmount,
            };
          }),
      };
      service = new BookingCheckoutService(
        commands as never,
        config,
        checkout,
        vnpay,
        rooms,
        coupons as never,
      );
    });

    beforeEach(async () => {
      bookingAmount = 160_000;
      jest.clearAllMocks();
      await db.query(
        'TRUNCATE checkout_requests, bookings, booking_payments, meeting_rooms, revenue_splits RESTART IDENTITY',
      );
      await db.query(
        'UPDATE instructor_profiles SET total_earned=0, pending_payout=0',
      );
    });

    afterAll(async () => {
      if (!db.isInitialized) return;
      try {
        await db.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
      } finally {
        await db.destroy();
      }
    });

    function paid(paymentId: number, transactionId = '776001') {
      return {
        verified: true,
        status: 'success' as const,
        amount: 160000,
        orderId: 0,
        transactionId,
        rawResponse: {
          vnp_TxnRef: 'B' + paymentId,
          vnp_TransactionStatus: '00',
        },
      };
    }

    it('reuses one checkout for concurrent identical requests and rejects key reuse with new input', async () => {
      const [first, repeated] = await Promise.all([
        service.createCheckout(input),
        service.createCheckout(input),
      ]);
      expect(first).toEqual(repeated);
      expect(new URL(first.paymentUrl).searchParams.get('vnp_TxnRef')).toBe(
        'B' + first.paymentId,
      );
      expect(await db.query('SELECT id FROM booking_payments')).toHaveLength(1);
      await expect(
        service.createCheckout({ ...input, notes: 'changed' }),
      ).rejects.toMatchObject({ status: 409 });
      await expect(
        service.getPaymentStatus(10, first.bookingId),
      ).resolves.toEqual({ status: 1, amount: 160000 });
      await expect(
        service.getPaymentStatus(99, first.bookingId),
      ).rejects.toMatchObject({ status: 404 });
      await expect(
        service.getCheckoutStatus(input.studentId, input.instructorId, input.idempotencyKey),
      ).resolves.toEqual({ bookingId: first.bookingId, status: 1, checkoutOpen: true });
      await expect(
        service.getCheckoutStatus(99, input.instructorId, input.idempotencyKey),
      ).resolves.toBeNull();
      await expect(
        service.getCheckoutStatus(input.studentId, 999, input.idempotencyKey),
      ).resolves.toBeNull();
      await service.settleVnpay(first.paymentId, paid(first.paymentId));
      await expect(
        service.getCheckoutStatus(input.studentId, input.instructorId, input.idempotencyKey),
      ).resolves.toEqual({ bookingId: first.bookingId, status: 2, checkoutOpen: false });
    });

    it('allows only one overlapping checkout with different users and keys', async () => {
      const results = await Promise.allSettled([
        service.createCheckout(input),
        service.createCheckout({
          ...input,
          studentId: 11,
          startTime: '09:30:00',
          endTime: '10:30:00',
          idempotencyKey: 'different',
        }),
      ]);
      expect(results.map((result) => result.status).sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
      expect(await db.query('SELECT id FROM bookings')).toHaveLength(1);
      expect(
        await db.query('SELECT request_key FROM checkout_requests'),
      ).toHaveLength(1);
    });

    it('confirms only one of two competing free bookings and replays the winner', async () => {
      bookingAmount = 0;
      const createVnpay = jest.spyOn(vnpay, 'createPaymentUrl');
      try {
        const requests = [
          input,
          { ...input, studentId: 11, idempotencyKey: 'competing-free-booking' },
        ];
        const outcomes = await Promise.allSettled(requests.map((request) => service.createCheckout(request)));
        const winner = outcomes.findIndex((outcome) => outcome.status === 'fulfilled');
        const result = outcomes[winner];
        expect(result?.status).toBe('fulfilled');
        if (result?.status !== 'fulfilled') throw new Error('Expected a successful booking');
        const first = result.value;
        expect(outcomes[1 - winner]).toMatchObject({ status: 'rejected', reason: new Error('slot occupied') });
        await expect(service.createCheckout(requests[winner])).resolves.toEqual(first);
        expect(first).toMatchObject({ amount: 0, status: 2 });
        expect(first.paymentUrl).toContain('/payment/result?type=booking');
        expect(createVnpay).not.toHaveBeenCalled();
        expect(await db.query('SELECT status FROM bookings')).toEqual([{ status: 2 }]);
        expect(await db.query('SELECT gateway FROM booking_payments')).toEqual([{ gateway: 'INTERNAL' }]);
        expect(await db.query('SELECT id FROM meeting_rooms')).toHaveLength(1);
        expect(await db.query('SELECT booking_id FROM revenue_splits')).toHaveLength(0);
      } finally {
        createVnpay.mockRestore();
      }
    });

    it('rolls back a booking when its discounted total is below 10,000 VND', async () => {
      coupons.validate.mockResolvedValueOnce({
        coupon: { id: 12 },
        discountAmount: bookingAmount - 9_999,
      });
      await expect(service.createCheckout({ ...input, couponId: 12 })).rejects.toThrow('10.000 ₫');
      for (const table of ['bookings', 'booking_payments', 'checkout_requests']) {
        expect(await db.query('SELECT * FROM ' + table)).toHaveLength(0);
      }
      expect(coupons.recordUsage).not.toHaveBeenCalled();
    });

    it('confirms a fully discounted booking without issuing a VNPay link', async () => {
      const coupon = { id: 12 };
      coupons.validate.mockResolvedValueOnce({ coupon, discountAmount: bookingAmount });
      const result = await service.createCheckout({ ...input, couponId: 12 });
      expect(result).toMatchObject({ amount: 0, status: 2 });
      expect(result.paymentUrl).toContain('/payment/result?type=booking');
      expect(coupons.recordUsage).toHaveBeenCalledTimes(1);
      expect(await db.query('SELECT gateway FROM booking_payments')).toEqual([{ gateway: 'INTERNAL' }]);
    });

    it('rolls back booking, payment and key on checkout failure and allows the same key to retry', async () => {
      jest
        .spyOn(vnpay, 'createPaymentUrl')
        .mockRejectedValueOnce(new Error('checkout failed'));
      await expect(service.createCheckout(input)).rejects.toThrow(
        'checkout failed',
      );
      for (const table of [
        'bookings',
        'booking_payments',
        'checkout_requests',
      ]) {
        expect(await db.query('SELECT * FROM ' + table)).toHaveLength(0);
      }
      await expect(service.createCheckout(input)).resolves.toMatchObject({
        status: 1,
      });
    });

    it('rolls back settlement when room creation fails, then settles simultaneous notifications once', async () => {
      const payment = await service.createCheckout(input);
      const verify = paid(payment.paymentId);
      jest
        .spyOn(rooms, 'create')
        .mockRejectedValueOnce(new Error('room failed'));
      await expect(
        service.settleVnpay(payment.paymentId, verify),
      ).rejects.toThrow('room failed');
      expect(
        await service.getPaymentStatus(10, payment.bookingId),
      ).toMatchObject({ status: 1 });
      expect(await db.query('SELECT * FROM revenue_splits')).toHaveLength(0);
      const outcomes = await Promise.all([
        service.settleVnpay(payment.paymentId, verify),
        service.settleVnpay(payment.paymentId, verify),
      ]);
      expect(outcomes.sort()).toEqual(['duplicate', 'processed']);
      expect(
        await service.getPaymentStatus(10, payment.bookingId),
      ).toMatchObject({ status: 2 });
      expect(await db.query('SELECT * FROM meeting_rooms')).toHaveLength(1);
      expect(await db.query('SELECT * FROM revenue_splits')).toHaveLength(1);
      expect(
        await db.query('SELECT total_earned FROM instructor_profiles'),
      ).toEqual([{ total_earned: '112000' }]);
      expect((await service.createCheckout(input)).paymentUrl).toContain(
        '/payment/result?type=booking',
      );
    });

    it('keeps the slot reserved on unknown results, backs off on errors and releases after a signed absence', async () => {
      const p = await service.createCheckout(input);
      await db.query("UPDATE bookings SET created_at=now()-interval '1 hour'");
      await db.query(
        "UPDATE booking_payments SET checkout_expires_at=now()-interval '1 hour', reconcile_after=now()",
      );
      const result = await service.createCheckout(input);
      expect(result.paymentUrl).toContain('/payment/result');
      await expect(
        service.createCheckout({ ...input, studentId: 11 }),
      ).rejects.toThrow('slot occupied');
      await expect(
        checkout.run((manager) =>
          lockBookingForManualChange(manager, p.bookingId),
        ),
      ).rejects.toMatchObject({ status: 409 });
      const query = jest
        .spyOn(vnpay, 'queryTransaction')
        .mockRejectedValueOnce(new Error('temporary failure'))
        .mockResolvedValueOnce('not-found');
      const worker = new BookingReconciliationService(db, vnpay, service);
      await worker.reconcileDuePayments();
      await worker.reconcileDuePayments();
      expect(query).toHaveBeenCalledTimes(1);
      expect(await service.getPaymentStatus(10, p.bookingId)).toMatchObject({
        status: 1,
      });
      await db.query('UPDATE booking_payments SET reconcile_after=now()');
      await worker.reconcileDuePayments();
      expect(await service.getPaymentStatus(10, p.bookingId)).toMatchObject({
        status: 0,
      });
      await expect(
        service.createCheckout({ ...input, studentId: 11 }),
      ).resolves.toMatchObject({ status: 1 });
      query.mockRestore();
    });

    it('rejects the wrong reference or amount and prevents reuse of a settled VNPay transaction', async () => {
      const a = await service.createCheckout(input);
      const b = await service.createCheckout({
        ...input,
        startTime: '10:00:00',
        endTime: '11:00:00',
        idempotencyKey: 'other',
      });
      await expect(
        service.settleVnpay(b.paymentId, paid(a.paymentId)),
      ).resolves.toBe('not-found');
      await expect(
        service.settleVnpay(a.paymentId, { ...paid(a.paymentId), amount: 10 }),
      ).resolves.toBe('invalid-amount');
      await expect(
        service.settleVnpay(a.paymentId, paid(a.paymentId)),
      ).resolves.toBe('processed');
      await expect(
        service.settleVnpay(b.paymentId, paid(b.paymentId)),
      ).resolves.toBe('conflict');
      expect(await db.query('SELECT * FROM revenue_splits')).toHaveLength(1);
    });
    it('settles a successful QueryDR racing with IPN only once', async () => {
      const p = await service.createCheckout(input);
      await db.query('UPDATE booking_payments SET reconcile_after=now()');
      const result = paid(p.paymentId);
      const query = jest
        .spyOn(vnpay, 'queryTransaction')
        .mockImplementationOnce(async () => {
          await expect(service.settleVnpay(p.paymentId, result)).resolves.toBe(
            'processed',
          );
          return result;
        });
      await new BookingReconciliationService(
        db,
        vnpay,
        service,
      ).reconcileDuePayments();
      expect(query).toHaveBeenCalledWith(
        'B' + p.paymentId,
        expect.stringMatching(/^\d{14}$/),
      );
      expect(await db.query('SELECT * FROM revenue_splits')).toHaveLength(1);
      expect(await db.query('SELECT * FROM meeting_rooms')).toHaveLength(1);
      expect(
        await db.query('SELECT reconcile_after FROM booking_payments'),
      ).toEqual([{ reconcile_after: null }]);
      query.mockRestore();
    });

    it('confirms a signed browser return without IPN and safely accepts a later IPN', async () => {
      const payment = await service.createCheckout(input);
      const params = {
        vnp_Amount: '16000000',
        vnp_ResponseCode: '00',
        vnp_TmnCode: 'TEST',
        vnp_TransactionNo: '776001',
        vnp_TransactionStatus: '00',
        vnp_TxnRef: 'B' + payment.paymentId,
      };
      const signature = createHmac('sha512', 'fixture-secret')
        .update(new URLSearchParams(params).toString())
        .digest('hex');
      const query = { ...params, vnp_SecureHash: signature };
      const module = await Test.createTestingModule({
        controllers: [BookingPaymentCallbackController],
        providers: [{ provide: BookingCheckoutService, useValue: service }],
      }).compile();
      const app = module.createNestApplication();
      try {
        await app.init();
        const http = request(app.getHttpServer());
        await http
          .get('/bookings/payment/vnpay')
          .query({ ...query, vnp_Amount: '100' })
          .expect(400);
        await expect(
          service.getPaymentStatus(10, payment.bookingId),
        ).resolves.toMatchObject({ status: 1 });
        const result = await http
          .get('/bookings/payment/vnpay')
          .query(query)
          .expect(302);
        expect(
          new URL(result.headers.location).searchParams.get('bookingId'),
        ).toBe(String(payment.bookingId));
        await expect(
          service.getPaymentStatus(10, payment.bookingId),
        ).resolves.toMatchObject({ status: 2 });
        await http.get('/bookings/payment/vnpay').query(query).expect(302);
        await expect(
          service.settleVnpay(payment.paymentId, paid(payment.paymentId)),
        ).resolves.toBe('duplicate');
        expect(
          await db.query('SELECT booking_id FROM revenue_splits'),
        ).toHaveLength(1);
        expect(
          await db.query('SELECT booking_id FROM meeting_rooms'),
        ).toHaveLength(1);
      } finally {
        await app.close();
      }
    });

    it('cancels a failed payment once and makes the slot available', async () => {
      const p = await service.createCheckout(input);
      const base = paid(p.paymentId);
      const failure = {
        ...base,
        status: 'failed' as const,
        transactionId: '0',
        rawResponse: { ...base.rawResponse, vnp_TransactionStatus: '02' },
      };
      await expect(service.settleVnpay(p.paymentId, failure)).resolves.toBe(
        'processed',
      );
      await expect(service.settleVnpay(p.paymentId, failure)).resolves.toBe(
        'duplicate',
      );
      expect(await service.getPaymentStatus(10, p.bookingId)).toMatchObject({
        status: 0,
      });
      expect(await db.query('SELECT * FROM revenue_splits')).toHaveLength(0);
      await expect(
        service.createCheckout({ ...input, studentId: 11 }),
      ).resolves.toMatchObject({ status: 1 });
    });
  },
);
