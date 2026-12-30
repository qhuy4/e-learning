import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, EntitySchema } from 'typeorm';
import { CheckoutTransaction } from '@/common/database/checkout-transaction';
import { CreateOrderHandler } from '@/modules/orders/application/command-handler/create-order.handler';
import { CreateOrderCommand } from '@/modules/orders/application/command/create-order.command';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';
import { ProcessPaymentHandler } from './command-handler/process-payment.handler';
import { ProcessPaymentCommand } from './command/process-payment.command';
import { ProcessPaymentCallbackHandler } from './command-handler/process-payment-callback.handler';
import { VnpayReconciliationService } from './vnpay-reconciliation.service';
import { Payment } from '../domain/entity/payment.entity';
import { PaymentGateway } from '../domain/enum/payment-gateway.enum';

const connection = process.env.CHECKOUT_TEST_DATABASE_URL;
const fixture = process.env.CHECKOUT_TEST_LOCAL_DB === '1';
(connection || fixture ? describe : describe.skip)(
  'checkout transactions on PostgreSQL',
  () => {
    const schema = `checkout_test_${randomUUID().replace(/-/g, '')}`;
    const options = connection
      ? { url: connection }
      : {
          host: process.env.DB_HOST,
          port: Number(process.env.DB_PORT ?? 5432),
          username: process.env.DB_USERNAME,
          password: process.env.DB_PASSWORD,
          database: process.env.DB_DATABASE,
        };
    const courseTable = new EntitySchema({
      name: 'CheckoutFixtureCourse',
      tableName: 'courses',
      schema,
      columns: {
        id: { type: 'bigint', primary: true },
        instructorId: { type: 'bigint', name: 'instructor_id' },
        price: { type: 'numeric' },
        status: { type: 'int' },
      },
    });
    const db = new DataSource({
      type: 'postgres',
      ...options,
      entities: [courseTable],
      extra: { options: `-c search_path=${schema}` },
    });
    const context = new AsyncLocalStorage<EntityManager>();
    const transaction = new CheckoutTransaction(db);
    const originalRun = transaction.run.bind(transaction);
    transaction.run = (work) =>
      originalRun((manager) => context.run(manager, () => work(manager)));
    const query = (sql: string, values?: unknown[]) =>
      context.getStore()!.query(sql, values);
    const orders = {
      async create(order, items) {
        const [row] = await query(
          'INSERT INTO orders (user_id, status, total, currency) VALUES ($1,$2,$3,$4) RETURNING id',
          [order.userId, order.status, order.total, order.currency],
        );
        for (const item of items)
          await query(
            'INSERT INTO order_items (order_id,course_id,instructor_id,final_price,discount_amount) VALUES ($1,$2,$3,$4,$5)',
            [
              row.id,
              item.courseId,
              item.instructorId,
              item.finalPrice,
              item.unitPrice - item.finalPrice,
            ],
          );
        return { ...order, id: row.id };
      },
      async findById(id: number) {
        const [row] = await query('SELECT * FROM orders WHERE id=$1', [id]);
        if (!row) return null;
        const items = await query(
          'SELECT course_id AS "courseId", final_price AS "finalPrice" FROM order_items WHERE order_id=$1',
          [id],
        );
        return {
          id,
          userId: Number(row.user_id),
          status: Number(row.status),
          total: Number(row.total),
          currency: row.currency,
          items,
        };
      },
    };
    const payments = {
      async create(payment: Payment) {
        const [row] = await query(
          'INSERT INTO payments (order_id, gateway, status, amount, currency) VALUES ($1,$2,$3,$4,$5) RETURNING id',
          [
            payment.orderId,
            payment.gateway,
            payment.status,
            payment.amount,
            payment.currency,
          ],
        );
        payment.id = row.id;
        return payment;
      },
      async findById(id: number) {
        const [row] = await query('SELECT * FROM payments WHERE id=$1', [id]);
        return row
          ? Payment.restore({
              id,
              orderId: row.order_id,
              gateway: row.gateway,
              status: Number(row.status),
              transactionId: row.transaction_id,
              amount: Number(row.amount),
              currency: row.currency,
              paidAt: row.paid_at,
              gatewayResponse: null,
              createdAt: row.created_at,
              updatedAt: null,
            })
          : null;
      },
      async update(payment: Payment) {
        await query(
          'UPDATE payments SET status=$2, transaction_id=$3, paid_at=$4 WHERE id=$1',
          [payment.id, payment.status, payment.transactionId, payment.paidAt],
        );
        return payment;
      },
    };
    const gateway = {
      canSettleLocalSandboxReturn: () => false,
      createCoursePaymentReference: (orderId: number, paymentId: number) => `C${orderId}P${paymentId}`,
      createPaymentUrl: jest.fn(async () => ({
        paymentUrl: 'https://example.invalid/?vnp_CreateDate=20261202190100',
        transactionId: 'initial',
      })),
    };
    // The fixture uses lightweight SQL adapters; production uses its transaction-bound TypeORM repositories.
    const createOrder = new CreateOrderHandler(
      orders as never,
      {} as never,
      db.getRepository(courseTable) as never,
      transaction,
    );
    const start = new ProcessPaymentHandler(
      payments as never,
      gateway as never,
      {} as never,
      orders as never,
      transaction,
    );
    const settle = new ProcessPaymentCallbackHandler(
      payments as never,
      orders as never,
      transaction,
      { publish: jest.fn() } as never,
    );

    beforeAll(async () => {
      await db.initialize();
      await db.query(`CREATE SCHEMA "${schema}"`);
      await db.query(`
      CREATE TABLE users (id bigint PRIMARY KEY);
      CREATE TABLE courses (id bigint PRIMARY KEY, instructor_id bigint, price numeric, status int, deleted_at timestamptz, title text);
      CREATE TABLE orders (id serial PRIMARY KEY, user_id bigint, coupon_id bigint, order_code varchar, status varchar, total numeric, currency text, paid_at timestamptz, updated_at timestamptz);
      CREATE TABLE order_items (id serial PRIMARY KEY, order_id bigint, course_id bigint, instructor_id bigint, final_price numeric, discount_amount numeric);
      CREATE TABLE payments (id serial PRIMARY KEY, order_id bigint, gateway text, status varchar, amount numeric, currency text, transaction_id text, paid_at timestamptz, created_at timestamptz DEFAULT NOW(), updated_at timestamptz);
      CREATE TABLE enrollments (id serial PRIMARY KEY, user_id bigint, course_id bigint, status int, progress int, price_paid numeric, currency text, enrolled_at timestamptz, created_at timestamptz, updated_at timestamptz, expires_at timestamptz, deleted_at timestamptz);
      CREATE TABLE instructor_profiles (id serial PRIMARY KEY, user_id bigint, revenue_share_pct numeric, total_earned numeric, pending_payout numeric, updated_at timestamptz);
      CREATE TABLE revenue_splits (order_item_id bigint, instructor_id bigint, course_id bigint, gross_amount numeric, platform_fee_pct numeric, platform_fee_amount numeric,
        instructor_share_pct numeric, instructor_amount numeric, coupon_discount numeric, payout_status text, created_at timestamptz, updated_at timestamptz);
      INSERT INTO users VALUES (7);
      INSERT INTO courses VALUES (12, 9, 250000, ${CourseStatus.PUBLISHED});
      INSERT INTO instructor_profiles (user_id,revenue_share_pct,total_earned,pending_payout) VALUES (9,70,0,0);
    `);
      await db.query(
        readFileSync(
          'src/database/migrate/029_checkout_idempotency.sql',
          'utf8',
        ),
      );
    });

    afterAll(async () => {
      if (!db.isInitialized) return;
      await db.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await db.destroy();
    });

    it('replays checkout requests, rolls back failed fulfillment, then settles one concurrent retry', async () => {
      const data = {
        userId: 7,
        idempotencyKey: 'order-a',
        items: [{ courseId: 12 }],
      };
      const create = () => createOrder.execute(new CreateOrderCommand(data));
      const [order, replay, separateTab] = await Promise.all([
        create(),
        create(),
        createOrder.execute(
          new CreateOrderCommand({ ...data, idempotencyKey: 'order-b' }),
        ),
      ]);
      expect(replay.id).toBe(order.id);
      expect(separateTab.id).toBe(order.id);
      await expect(
        createOrder.execute(
          new CreateOrderCommand({ ...data, items: [{ courseId: 99 }] }),
        ),
      ).rejects.toMatchObject({ status: 409 });

      const pay = (idempotencyKey: string) =>
        start.execute({
          data: {
            orderId: order.id!,
            userId: 7,
            gateway: PaymentGateway.VNPAY,
            idempotencyKey,
          },
        });
      gateway.createPaymentUrl.mockRejectedValueOnce(
        new Error('gateway unavailable'),
      );
      await expect(pay('payment-a')).rejects.toThrow('gateway unavailable');
      expect(await db.query('SELECT id FROM payments')).toEqual([]);
      const [payment, duplicate, otherKey] = await Promise.all([
        pay('payment-a'),
        pay('payment-a'),
        pay('payment-b'),
      ]);
      expect([duplicate.id, otherKey.id]).toEqual([payment.id, payment.id]);
      expect(gateway.createPaymentUrl).toHaveBeenCalledTimes(2);

      const confirm = () =>
        settle.execute({
          data: {
            orderId: order.id!,
            paymentId: payment.id!,
            gateway: PaymentGateway.VNPAY,
            transactionId: 'sandbox-verified-1',
            status: 'success',
            amount: 250000,
            rawResponse: {},
          },
        });
      // Fail after payment/enrollment/revenue writes, immediately before marking the order paid.
      await db.query(
        'ALTER TABLE orders ADD CONSTRAINT reject_paid CHECK (status <> 3::text)',
      );
      await expect(confirm()).rejects.toThrow('reject_paid');
      expect(await db.query('SELECT status FROM payments')).toEqual([
        { status: '2' },
      ]);
      expect(await db.query('SELECT * FROM enrollments')).toEqual([]);
      expect(await db.query('SELECT * FROM revenue_splits')).toEqual([]);
      expect(
        await db.query('SELECT total_earned FROM instructor_profiles'),
      ).toEqual([{ total_earned: '0' }]);
      await db.query('ALTER TABLE orders DROP CONSTRAINT reject_paid');

      const results = await Promise.all([confirm(), confirm(), confirm()]);
      expect(results.map((r) => r.outcome).sort()).toEqual([
        'duplicate',
        'duplicate',
        'processed',
      ]);
      expect(await db.query('SELECT status FROM orders')).toEqual([
        { status: '3' },
      ]);
      expect(await db.query('SELECT status FROM payments')).toEqual([
        { status: '3' },
      ]);
      expect(await db.query('SELECT course_id FROM enrollments')).toEqual([
        { course_id: '12' },
      ]);
      expect(
        await db.query('SELECT instructor_amount FROM revenue_splits'),
      ).toEqual([{ instructor_amount: '175000.00' }]);
      expect(
        await db.query('SELECT total_earned FROM instructor_profiles'),
      ).toEqual([{ total_earned: '175000.00' }]);
      expect(await pay('payment-a')).toMatchObject({
        orderId: order.id,
        status: 3,
      });
    });

    it('blocks a cached checkout link when a course is suspended', async () => {
      await db.query('INSERT INTO courses (id,instructor_id,price,status) VALUES (14,9,250000,5)');
      const order = await createOrder.execute(new CreateOrderCommand({
        userId: 7, items: [{ courseId: 14 }], idempotencyKey: 'suspension-order',
      }));
      const checkout = () => start.execute(new ProcessPaymentCommand({
        userId: 7, orderId: Number(order.id), gateway: PaymentGateway.VNPAY, idempotencyKey: 'suspension-payment',
      }));
      await checkout();
      await db.query('UPDATE courses SET status=7 WHERE id=14');
      await expect(checkout()).rejects.toThrow('không còn mở bán');
      const [row] = await db.query('SELECT count(*)::int AS total FROM payments WHERE order_id=$1', [order.id]);
      expect(row.total).toBe(1);
    });

    it('retries and settles a legacy VNPay reference through QueryDR when the IPN is missing', async () => {
      const [order] = await db.query(
        "INSERT INTO orders (user_id,status,total,currency) VALUES (7,'1',10000,'VND') RETURNING id",
      );
      await db.query(
        'INSERT INTO order_items (order_id,course_id,instructor_id,final_price,discount_amount) VALUES ($1,13,9,10000,0)',
        [order.id],
      );
      const payment = await start.execute({
        data: { orderId: order.id, userId: 7, gateway: PaymentGateway.VNPAY },
      });
      await db.query(
        "UPDATE payments SET vnpay_reference=NULL, reconcile_after=NOW()-INTERVAL '1 minute' WHERE id=$1",
        [payment.id],
      );
      const vnpay = {
        queryTransaction: jest.fn().mockRejectedValueOnce(new Error('provider timeout')).mockResolvedValue({
          orderId: order.id,
          amount: 10_000,
          status: 'success',
          transactionId: 'sandbox-verified-2',
          rawResponse: { vnp_TxnRef: String(order.id) },
        }),
      };
      const bus = { execute: (command) => settle.execute(command) };
      const workers = [1, 2].map(
        () =>
          new VnpayReconciliationService(
            db,
            vnpay as never,
            bus as never,
            transaction,
          ),
      );
      await workers[0].reconcileDuePayments();
      const [waiting] = await db.query(
        'SELECT status, reconcile_after > NOW() AS scheduled FROM payments WHERE id=$1',
        [payment.id],
      );
      expect(waiting).toEqual({ status: '2', scheduled: true });
      await db.query(
        "UPDATE payments SET reconcile_after=NOW()-INTERVAL '1 minute' WHERE id=$1",
        [payment.id],
      );
      await Promise.all(workers.map((worker) => worker.reconcileDuePayments()));
      expect(vnpay.queryTransaction).toHaveBeenCalledTimes(2);
      expect(vnpay.queryTransaction).toHaveBeenLastCalledWith(String(order.id), expect.any(String));
      expect(
        await db.query(
          'SELECT status, reconcile_after FROM payments WHERE id=$1',
          [payment.id],
        ),
      ).toEqual([{ status: '3', reconcile_after: null }]);
      expect(
        await db.query(
          'SELECT status FROM enrollments WHERE user_id=7 AND course_id=13',
        ),
      ).toEqual([{ status: 1 }]);
    });
  },
);
