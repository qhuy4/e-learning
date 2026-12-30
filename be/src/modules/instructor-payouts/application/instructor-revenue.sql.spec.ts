import { DataSource } from 'typeorm';
import { payoutBalance, paidCourseSales } from './instructor-revenue.sql';

const local = process.env.CHECKOUT_TEST_LOCAL_DB === '1' &&
  ['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST ?? '');

(local ? describe : describe.skip)('Instructor revenue on PostgreSQL', () => {
  const db = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    extra: { max: 1, options: '-c search_path=pg_temp -c timezone=UTC' },
  });

  beforeAll(async () => {
    await db.initialize();
    await db.query(`
      CREATE TEMP TABLE orders (id bigint, status int, paid_at timestamp, created_at timestamp);
      CREATE TEMP TABLE order_items (id bigint, order_id bigint, course_id bigint, instructor_id bigint, final_price numeric);
      CREATE TEMP TABLE payments (order_id bigint, status int);
      CREATE TEMP TABLE bookings (id bigint, instructor_id bigint, status int, payment_status int);
      CREATE TEMP TABLE revenue_splits (
        id bigint, order_item_id bigint, booking_id bigint, instructor_id bigint,
        gross_amount numeric, platform_fee_amount numeric, instructor_amount numeric,
        platform_fee_pct numeric, instructor_share_pct numeric, payout_status text, created_at timestamp
      );
      CREATE TEMP TABLE instructor_profiles (id bigint, user_id bigint);
      CREATE TEMP TABLE instructor_payout_accounts (id bigint, instructor_profile_id bigint);
      CREATE TEMP TABLE instructor_payouts (
        id bigint, instructor_id bigint, payout_account_id bigint, status int,
        total_gross numeric, total_platform_fee numeric, total_instructor_amount numeric,
        period_start date, period_end date
      );
      INSERT INTO orders (id, status) VALUES (1,3),(2,6),(3,1),(4,5),(5,3),(6,3);
      INSERT INTO order_items SELECT id, id, 1, 9, 100000 FROM orders;
      INSERT INTO payments VALUES (5,6);
      INSERT INTO revenue_splits
        SELECT id,id,NULL,9,100000,30000,70000,30,70,'pending','2025-12-31 20:00:00'
        FROM orders WHERE id <> 6;
      INSERT INTO bookings VALUES (1,9,0,2),(2,9,2,2),(3,9,2,1);
      INSERT INTO revenue_splits
        SELECT id+10,NULL,id,9,50000,15000,35000,30,70,'pending','2026-01-02' FROM bookings;
      INSERT INTO instructor_profiles VALUES (99,9);
      INSERT INTO instructor_payout_accounts VALUES (7,99);
    `);
  });

  afterAll(async () => {
    if (db.isInitialized) await db.destroy();
  });

  it('counts paid sales but excludes cancelled, pending and refunded orders', async () => {
    const rows = await db.query(paidCourseSales, [9]);
    expect(rows.map((row) => Number(row.id)).sort()).toEqual([1, 6]);
  });

  it('only withdraws the net amounts from eligible splits', async () => {
    const [balance] = await db.query(payoutBalance, [9, null, null, null]);
    expect(Number(balance.net)).toBe(105000);
    expect(Number(balance.fee)).toBe(45000);
    expect(Number(balance.gross)).toBe(150000);
    expect(balance.periodStart).toBe('2026-01-01');
    expect(balance.periodEnd).toBe('2026-01-02');
    const [course] = await db.query(payoutBalance, [9, '2026-01-01', '2026-01-01', null]);
    expect(Number(course.net)).toBe(70000);
  });

  it.each([0, 1, 2, 3])('accounts for historical payout status %i', async (status) => {
    await db.query('BEGIN');
    try {
      await db.query(`INSERT INTO instructor_payouts VALUES (1,99,7,$1,100000,30000,70000,'2026-01-01','2026-01-01')`, [status]);
      const [balance] = await db.query(payoutBalance, [9, null, null, null]);
      expect(Number(balance.net)).toBe(status === 3 ? 105000 : 35000);
    } finally {
      await db.query('ROLLBACK');
    }
  });
});
