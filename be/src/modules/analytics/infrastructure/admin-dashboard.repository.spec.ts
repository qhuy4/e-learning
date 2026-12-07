import { randomUUID } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { ResponseInterceptor } from '@/common/exception/response.interceptor';
import { Role } from '@/common/enum/role.enum';
import { AdminDashboardModule } from '../admin-dashboard.module';
import { adminDashboardPeriod } from '../application/admin-dashboard-period';
import { AdminDashboardRepository } from './admin-dashboard.repository';

describe('admin dashboard periods', () => {
  it('uses contiguous equal-length periods even across months', () => {
    expect(
      adminDashboardPeriod('2026-11-30', '2026-12-01', '2026-12-06'),
    ).toEqual({
      from: '2026-11-30',
      to: '2026-12-01',
      previousFrom: '2026-11-28',
      previousTo: '2026-11-29',
      bucketDays: 1,
    });
  });

  it.each([
    ['2026-02-30', '2026-03-01'],
    ['2026-12-01', undefined],
    ['2026-12-02', '2026-12-01'],
    ['2024-01-01', '2026-01-01'],
    ['2026-12-02', '2026-12-07'],
  ])('rejects the invalid period %s to %s', (from, to) => {
    expect(() => adminDashboardPeriod(from, to, '2026-12-06')).toThrow();
  });
});

const connection = process.env.CHECKOUT_TEST_DATABASE_URL;
const local = process.env.CHECKOUT_TEST_LOCAL_DB === '1';

(connection || local ? describe : describe.skip)(
  'admin dashboard on PostgreSQL',
  () => {
    const schema = 'dashboard_test_' + randomUUID().replaceAll('-', '');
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
      extra: { options: '-c search_path=' + schema },
    });
    const repository = new AdminDashboardRepository(db);
    const period = adminDashboardPeriod(
      '2026-12-01',
      '2026-12-02',
      '2026-12-06',
    );

    beforeAll(async () => {
      await db.initialize();
      await db.query('CREATE SCHEMA ' + schema);
      await db.query(`
      CREATE TABLE courses(id bigint, parent_id bigint, created_at timestamp, deleted_at timestamp, status int, title text, version int);
      CREATE TABLE users(id bigint, role int, name text, created_at timestamp, deleted_at timestamp);
      CREATE TABLE instructor_profiles(id bigint, user_id bigint, approved_at timestamp);
      CREATE TABLE orders(id bigint, status text, total numeric, currency text, paid_at timestamp, created_at timestamp);
      CREATE TABLE payments(order_id bigint, status text, paid_at timestamp);
      CREATE TABLE order_items(id bigint, order_id bigint, course_id bigint, instructor_id bigint, final_price numeric);
      CREATE TABLE bookings(id bigint, instructor_id bigint);
      CREATE TABLE booking_payments(booking_id bigint, status int, amount numeric, currency text, updated_at timestamptz);
      CREATE TABLE revenue_splits(id bigint, order_item_id bigint, booking_id bigint, platform_fee_amount numeric, created_at timestamp);
      CREATE TABLE instructor_payouts(status int, created_at timestamp);
      CREATE TABLE instructor_applications(status text);
      CREATE TABLE blog_posts(working_revision_id bigint, deleted_at timestamptz, archived_at timestamptz);
      CREATE TABLE blog_revisions(id bigint, status text);
      CREATE TABLE reviews(course_id bigint, rating int, status int, deleted_at timestamp);

      INSERT INTO courses VALUES
        (1,NULL,'2025-01-01','2026-01-01',6,'Original',1),
        (2,1,'2026-12-01',NULL,6,'Middle',2),
        (3,2,'2026-12-02',NULL,5,'Current',3),
        (4,NULL,'2026-12-01',NULL,2,'New course',1),
        (5,4,'2026-12-02',NULL,2,'Extra draft',2);
      INSERT INTO users VALUES
        (10,2,'Giảng viên','2025-01-01',NULL),
        (11,3,'Học viên','2026-12-01',NULL),
        (12,3,'Kỳ trước','2026-11-29',NULL),
        (13,3,'Đã xóa','2026-12-01','2026-12-02');
      INSERT INTO instructor_profiles VALUES (1,10,'2026-12-02');
      INSERT INTO orders VALUES
        (1,'3',80000,'VND','2026-12-01 00:00:00','2026-11-30'),
        (2,'3',90000,'VND',NULL,'2026-11-30'),
        (3,'3',50000,'VND',NULL,'2026-11-30'),
        (4,'1',100000,'VND',NULL,'2026-12-02'),
        (5,'5',110000,'VND','2026-12-01','2026-12-01'),
        (6,'3',0,'VND','2026-12-01','2026-12-01'),
        (7,'3',120000,'USD','2026-12-01','2026-12-01'),
        (8,'3',10000,'VND',NULL,NULL);
      INSERT INTO payments VALUES (2,'3','2026-12-02'), (2,'4','2026-11-29');
      INSERT INTO order_items VALUES
        (1,1,1,10,35000), (2,1,2,10,45000), (3,2,3,10,90000),
        (4,3,3,10,50000), (5,4,3,10,100000), (6,6,3,10,0);
      INSERT INTO bookings VALUES (1,10), (2,10), (3,10), (4,10);
      INSERT INTO booking_payments VALUES
        (1,2,20000,'VND','2026-11-30 17:00:00Z'),
        (2,1,40000,'VND','2026-12-01 08:00:00Z'),
        (3,2,0,'VND','2026-12-02 10:00:00Z'),
        (4,2,60000,'VND','2026-12-02 17:00:00Z');
      INSERT INTO revenue_splits VALUES
        (1,1,NULL,10000,'2026-12-01'), (2,1,NULL,10500,'2026-12-01'),
        (3,2,NULL,13500,'2026-12-01'), (4,NULL,1,6000,NULL);
      INSERT INTO instructor_payouts VALUES (0,'2026-11-29'), (1,'2026-12-01'), (2,'2026-12-02');
      INSERT INTO instructor_applications VALUES ('PENDING_REVIEW'),('PENDING_INFORMATION');
      INSERT INTO blog_revisions VALUES (1,'PENDING_REVIEW'),(2,'PENDING_REVIEW'),(3,'PENDING_REVIEW');
      INSERT INTO blog_posts VALUES (1,NULL,NULL),(2,NULL,'2026-12-01'),(3,'2026-12-01',NULL);
      INSERT INTO reviews SELECT 3,3,1,NULL FROM generate_series(1,5);
      INSERT INTO reviews SELECT 2,1,1,NULL FROM generate_series(1,5);
      INSERT INTO reviews VALUES (3,5,0,NULL), (3,5,1,'2026-12-01');
    `);
    });

    afterAll(async () => {
      if (!db.isInitialized) return;
      try {
        await db.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
      } finally {
        await db.destroy();
      }
    });

    it('counts each settled order once and uses recorded commission and settlement dates', async () => {
      const { current, previous, trend, undatedPaidOrders } =
        await repository.overview(period);
      expect(undatedPaidOrders).toBe(1);
      expect(current).toMatchObject({
        courseRevenue: 170_000,
        bookingRevenue: 20_000,
        commission: 30_000,
        courseTransactions: 2,
        bookingTransactions: 1,
        missingSplits: 1,
        estimatedOrderDates: 0,
        payoutRequests: 2,
      });
      expect(previous).toMatchObject({
        courseRevenue: 50_000,
        bookingRevenue: 0,
        estimatedOrderDates: 1,
        payoutRequests: 1,
      });
      expect(trend).toEqual([
        expect.objectContaining({
          from: '2026-12-01',
          courseRevenue: 80_000,
          bookingRevenue: 20_000,
          newStudents: 1,
          previousStudents: 1,
        }),
        expect.objectContaining({
          from: '2026-12-02',
          courseRevenue: 90_000,
          bookingRevenue: 0,
          previousRevenue: 50_000,
        }),
      ]);
    });

    it('groups multigeneration courses and keeps a separate live moderation queue', async () => {
      const stats = await repository.overview(period);
      expect(stats.totals).toEqual({ courses: 2, instructors: 1, students: 2 });
      expect(stats.current).toMatchObject({
        newCourses: 1,
        newInstructors: 1,
        newStudents: 1,
      });
      expect(stats.topCourses).toEqual([
        { rootId: '1', id: '3', title: 'Current', sales: 3, revenue: 170_000 },
      ]);
      expect(stats.topInstructors).toEqual([
        {
          id: '10',
          name: 'Giảng viên',
          courseRevenue: 170_000,
          bookingRevenue: 20_000,
        },
      ]);
      await expect(repository.workQueue()).resolves.toEqual({
        courses: 1,
        instructors: 1,
        articles: 1,
        payouts: 1,
        lowRatedCourses: 1,
      });
    });

    it('exposes the filtered overview to Admin only', async () => {
      const module = await Test.createTestingModule({
        imports: [AdminDashboardModule],
      })
        .overrideProvider(AdminDashboardRepository)
        .useValue(repository)
        .overrideGuard(JwtAuthGuard)
        .useValue({
          canActivate(context) {
            const req = context.switchToHttp().getRequest();
            const role = req.header('x-test-role');
            if (!role) throw new UnauthorizedException();
            req.user = { role: Number(role) };
            return true;
          },
        })
        .compile();
      const app = module.createNestApplication();
      app.useGlobalInterceptors(new ResponseInterceptor());
      await app.init();
      try {
        const api = request(app.getHttpServer());
        const url = '/admin/dashboard/stats';
        await api.get(url).expect(401);
        await api.get(url).set('x-test-role', String(Role.STUDENT)).expect(403);
        await api
          .get(url)
          .query({ from: period.from })
          .set('x-test-role', String(Role.ADMIN))
          .expect(400);
        const result = await api
          .get(url)
          .query({ from: period.from, to: period.to })
          .set('x-test-role', String(Role.ADMIN))
          .expect(200);
        expect(result.body.data.current.courseRevenue).toBe(170_000);
        expect(result.body.data.period.previousFrom).toBe('2026-11-29');
      } finally {
        await app.close();
      }
    });
  },
);
