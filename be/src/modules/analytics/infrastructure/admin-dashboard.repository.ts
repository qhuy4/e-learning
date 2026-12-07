import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { BookingPaymentStatus } from '@/modules/bookings/domain/enum/booking-payment-status.enum';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';
import { PayoutStatus } from '@/modules/instructor-payouts/domain/enum/payout-status.enum';
import { InstructorApplicationStatus } from '@/modules/instructor-applications/domain/enums/instructor-application-status.enum';
import { OrderStatus } from '@/modules/orders/domain/enum/order-status.enum';
import { PaymentStatus } from '@/modules/payments/domain/enum/payment-status.enum';
import { UserRole } from '@/modules/users/domain/enum/user.role';
import { AdminDashboardPeriod } from '../application/admin-dashboard-period';

export interface PeriodMetrics {
  courseRevenue: number;
  bookingRevenue: number;
  commission: number;
  newStudents: number;
  newInstructors: number;
  newCourses: number;
  courseTransactions: number;
  bookingTransactions: number;
  payoutRequests: number;
  missingSplits: number;
  estimatedOrderDates: number;
}

export interface AdminDashboardOverview {
  totals: { students: number; instructors: number; courses: number };
  undatedPaidOrders: number;
  current: PeriodMetrics;
  previous: PeriodMetrics;
  trend: Array<{
    from: string;
    to: string;
    courseRevenue: number;
    bookingRevenue: number;
    previousRevenue: number;
    newStudents: number;
    previousStudents: number;
  }>;
  topCourses: Array<{
    rootId: string;
    id: string | null;
    title: string;
    sales: number;
    revenue: number;
  }>;
  topInstructors: Array<{
    id: string;
    name: string;
    courseRevenue: number;
    bookingRevenue: number;
  }>;
}

export interface AdminDashboardWorkQueue {
  courses: number;
  instructors: number;
  articles: number;
  payouts: number;
  lowRatedCourses: number;
}

// Keep deleted ancestors in the traversal so a surviving version retains its original family.
const versionMap = `course_family AS (
  SELECT c.id, c.id AS root_id FROM courses c
  WHERE c.parent_id IS NULL OR NOT EXISTS (SELECT 1 FROM courses parent WHERE parent.id = c.parent_id)
  UNION ALL
  SELECT c.id, f.root_id FROM courses c JOIN course_family f ON f.id = c.parent_id
)`;

const overviewSql = `
WITH RECURSIVE ${versionMap},
bounds AS (
  SELECT $1::date AS start_day, $2::date AS end_day, $3::date AS previous_start, $4::int AS bucket_days
),
periods AS (
  SELECT start_day AS first, end_day AS last, true AS current_period FROM bounds
  UNION ALL
  SELECT previous_start, start_day - 1, false FROM bounds
),
families AS (
  SELECT f.root_id, min(c.created_at) AS created_at
  FROM course_family f JOIN courses c ON c.id = f.id
  GROUP BY f.root_id HAVING bool_or(c.deleted_at IS NULL)
),
accounts AS (
  SELECT u.role, u.created_at,
    CASE WHEN u.role = ${UserRole.INSTRUCTOR} THEN COALESCE(profile.approved_at, u.created_at) ELSE u.created_at END AS joined_at
  FROM users u
  LEFT JOIN LATERAL (
    SELECT approved_at FROM instructor_profiles WHERE user_id = u.id ORDER BY id DESC LIMIT 1
  ) profile ON u.role = ${UserRole.INSTRUCTOR}
  WHERE u.deleted_at IS NULL AND u.role IN (${UserRole.STUDENT}, ${UserRole.INSTRUCTOR})
),
paid_orders AS (
  SELECT o.id, o.total, stamp.day, (o.paid_at IS NULL AND settled.paid_at IS NULL) AS fallback_date
  FROM orders o
  LEFT JOIN LATERAL (
    SELECT p.paid_at FROM payments p
    WHERE o.paid_at IS NULL AND p.order_id = o.id AND p.status::text = '${PaymentStatus.COMPLETED}'
      AND p.paid_at IS NOT NULL ORDER BY p.paid_at DESC LIMIT 1
  ) settled ON true
  CROSS JOIN LATERAL (SELECT COALESCE(o.paid_at, settled.paid_at, o.created_at)::date AS day) stamp
  CROSS JOIN bounds b
  WHERE o.status::text = '${OrderStatus.PAID}' AND o.total > 0 AND upper(trim(o.currency)) = 'VND'
    AND stamp.day BETWEEN b.previous_start AND b.end_day
),
course_items AS (
  SELECT o.day, oi.course_id, oi.instructor_id, oi.final_price AS amount, split.platform_fee_amount AS commission
  FROM paid_orders o JOIN order_items oi ON oi.order_id = o.id
  LEFT JOIN LATERAL (
    SELECT platform_fee_amount FROM revenue_splits WHERE order_item_id = oi.id ORDER BY id DESC LIMIT 1
  ) split ON true
),
booking_sales AS (
  SELECT stamp.day, b.instructor_id, p.amount, split.platform_fee_amount AS commission
  FROM booking_payments p JOIN bookings b ON b.id = p.booking_id
  LEFT JOIN LATERAL (
    SELECT platform_fee_amount, created_at FROM revenue_splits WHERE booking_id = b.id ORDER BY id DESC LIMIT 1
  ) split ON true
  CROSS JOIN LATERAL (
    SELECT COALESCE(split.created_at, p.updated_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day
  ) stamp
  CROSS JOIN bounds dates
  WHERE p.status = ${BookingPaymentStatus.PAID} AND upper(trim(p.currency)) = 'VND'
    AND stamp.day BETWEEN dates.previous_start AND dates.end_day
),
events AS (
  SELECT day, 'courses' AS kind, total AS amount, fallback_date::int AS flag FROM paid_orders
  UNION ALL SELECT day, 'bookings', amount, 0 FROM booking_sales WHERE amount > 0
  UNION ALL SELECT day, 'commission', COALESCE(commission, 0), (commission IS NULL AND amount > 0)::int FROM course_items
  UNION ALL SELECT day, 'commission', COALESCE(commission, 0), (commission IS NULL AND amount > 0)::int FROM booking_sales
  UNION ALL SELECT joined_at::date, CASE WHEN role = ${UserRole.STUDENT} THEN 'students' ELSE 'instructors' END, 0, 0 FROM accounts
  UNION ALL SELECT created_at::date, 'catalog', 0, 0 FROM families
  UNION ALL SELECT created_at::date, 'payouts', 0, 0 FROM instructor_payouts
),
daily AS (
  SELECT day,
    COALESCE(sum(amount) FILTER (WHERE kind = 'courses'), 0) AS course_revenue,
    COALESCE(sum(amount) FILTER (WHERE kind = 'bookings'), 0) AS booking_revenue,
    COALESCE(sum(amount) FILTER (WHERE kind = 'commission'), 0) AS commission,
    count(*) FILTER (WHERE kind = 'courses') AS course_transactions,
    count(*) FILTER (WHERE kind = 'bookings') AS booking_transactions,
    count(*) FILTER (WHERE kind = 'students') AS students,
    count(*) FILTER (WHERE kind = 'instructors') AS instructors,
    count(*) FILTER (WHERE kind = 'catalog') AS courses,
    count(*) FILTER (WHERE kind = 'payouts') AS payouts,
    COALESCE(sum(flag) FILTER (WHERE kind = 'commission'), 0) AS missing_splits,
    COALESCE(sum(flag) FILTER (WHERE kind = 'courses'), 0) AS fallback_dates
  FROM events, bounds b WHERE day BETWEEN b.previous_start AND b.end_day GROUP BY day
),
metrics AS (
  SELECT p.current_period, jsonb_build_object(
    'courseRevenue', COALESCE(sum(d.course_revenue), 0), 'bookingRevenue', COALESCE(sum(d.booking_revenue), 0),
    'commission', COALESCE(sum(d.commission), 0), 'courseTransactions', COALESCE(sum(d.course_transactions), 0),
    'bookingTransactions', COALESCE(sum(d.booking_transactions), 0), 'newStudents', COALESCE(sum(d.students), 0),
    'newInstructors', COALESCE(sum(d.instructors), 0), 'newCourses', COALESCE(sum(d.courses), 0),
    'payoutRequests', COALESCE(sum(d.payouts), 0), 'missingSplits', COALESCE(sum(d.missing_splits), 0),
    'estimatedOrderDates', COALESCE(sum(d.fallback_dates), 0)
  ) AS value
  FROM periods p LEFT JOIN daily d ON d.day BETWEEN p.first AND p.last GROUP BY p.current_period
),
buckets AS (
  SELECT p.current_period, (d.day - p.first) / b.bucket_days AS idx,
    sum(d.course_revenue) AS courses, sum(d.booking_revenue) AS bookings, sum(d.students) AS students
  FROM periods p CROSS JOIN bounds b JOIN daily d ON d.day BETWEEN p.first AND p.last
  GROUP BY p.current_period, idx
),
course_ranks AS (
  SELECT COALESCE(f.root_id, ci.course_id) AS root_id, count(*) AS sales, sum(ci.amount) AS revenue
  FROM course_items ci CROSS JOIN bounds b LEFT JOIN course_family f ON f.id = ci.course_id
  WHERE ci.day >= b.start_day AND ci.amount > 0
  GROUP BY 1 ORDER BY sales DESC, revenue DESC, root_id LIMIT 5
),
instructor_ranks AS (
  SELECT instructor_id, sum(course_amount) AS course_revenue, sum(booking_amount) AS booking_revenue
  FROM (
    SELECT instructor_id, amount AS course_amount, 0 AS booking_amount FROM course_items, bounds
    WHERE day >= start_day AND amount > 0
    UNION ALL
    SELECT instructor_id, 0, amount FROM booking_sales, bounds WHERE day >= start_day AND amount > 0
  ) sales WHERE instructor_id IS NOT NULL
  GROUP BY instructor_id ORDER BY sum(course_amount + booking_amount) DESC, instructor_id LIMIT 5
)
SELECT
  (SELECT jsonb_build_object('students', count(*) FILTER (WHERE role = ${UserRole.STUDENT}),
    'instructors', count(*) FILTER (WHERE role = ${UserRole.INSTRUCTOR}), 'courses', (SELECT count(*) FROM families))
   FROM accounts) AS totals,
  (SELECT value FROM metrics WHERE current_period) AS current,
  (SELECT value FROM metrics WHERE NOT current_period) AS previous,
  (SELECT count(*)::int FROM orders o
    WHERE o.paid_at IS NULL AND o.created_at IS NULL AND o.total > 0
      AND o.status::text = '${OrderStatus.PAID}' AND upper(trim(o.currency)) = 'VND'
      AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.id
        AND p.status::text = '${PaymentStatus.COMPLETED}' AND p.paid_at IS NOT NULL)
  ) AS "undatedPaidOrders",
  COALESCE((SELECT jsonb_agg(jsonb_build_object(
    'from', to_char(b.start_day + i * b.bucket_days, 'YYYY-MM-DD'),
    'to', to_char(least(b.end_day, b.start_day + (i + 1) * b.bucket_days - 1), 'YYYY-MM-DD'),
    'courseRevenue', COALESCE(now.courses, 0), 'bookingRevenue', COALESCE(now.bookings, 0),
    'previousRevenue', COALESCE(prev.courses + prev.bookings, 0),
    'newStudents', COALESCE(now.students, 0), 'previousStudents', COALESCE(prev.students, 0)
  ) ORDER BY i)
    FROM bounds b CROSS JOIN LATERAL generate_series(0, (b.end_day - b.start_day) / b.bucket_days) i
    LEFT JOIN buckets now ON now.idx = i AND now.current_period
    LEFT JOIN buckets prev ON prev.idx = i AND NOT prev.current_period
  ), '[]'::jsonb) AS trend,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('rootId', r.root_id::text, 'id', representative.id::text,
    'title', COALESCE(representative.title, original.title, 'Khóa học #' || r.root_id),
    'sales', r.sales, 'revenue', r.revenue) ORDER BY r.sales DESC, r.revenue DESC, r.root_id)
    FROM course_ranks r LEFT JOIN courses original ON original.id = r.root_id
    LEFT JOIN LATERAL (
      SELECT c.id, c.title FROM course_family f JOIN courses c ON c.id = f.id
      WHERE f.root_id = r.root_id AND c.deleted_at IS NULL
      ORDER BY (c.status = ${CourseStatus.PUBLISHED}) DESC, c.version DESC NULLS LAST, c.id DESC LIMIT 1
    ) representative ON true
  ), '[]'::jsonb) AS "topCourses",
  COALESCE((SELECT jsonb_agg(jsonb_build_object('id', r.instructor_id::text,
    'name', COALESCE(u.name, 'Giảng viên #' || r.instructor_id),
    'courseRevenue', r.course_revenue, 'bookingRevenue', r.booking_revenue)
    ORDER BY r.course_revenue + r.booking_revenue DESC, r.instructor_id)
    FROM instructor_ranks r LEFT JOIN users u ON u.id = r.instructor_id
  ), '[]'::jsonb) AS "topInstructors"
`;

@Injectable()
export class AdminDashboardRepository {
  constructor(private readonly db: DataSource) {}

  async overview(
    period: AdminDashboardPeriod,
  ): Promise<AdminDashboardOverview> {
    const [row] = await this.db.query<AdminDashboardOverview[]>(overviewSql, [
      period.from,
      period.to,
      period.previousFrom,
      period.bucketDays,
    ]);
    return row;
  }

  async workQueue(): Promise<AdminDashboardWorkQueue> {
    const [row] = await this.db.query<AdminDashboardWorkQueue[]>(`
      WITH RECURSIVE ${versionMap}, low_rated AS (
        SELECT r.course_id FROM reviews r JOIN courses c ON c.id = r.course_id
        WHERE r.deleted_at IS NULL AND (r.status = 1 OR r.status IS NULL) AND r.rating BETWEEN 1 AND 5
          AND c.deleted_at IS NULL AND c.status = ${CourseStatus.PUBLISHED}
        GROUP BY r.course_id HAVING count(*) >= 5 AND avg(r.rating) < 4
      )
      SELECT
        (SELECT count(DISTINCT f.root_id)::int FROM course_family f JOIN courses c ON c.id = f.id
          WHERE c.deleted_at IS NULL AND c.status = ${CourseStatus.PENDING_REVIEW}) AS courses,
        (SELECT count(*)::int FROM instructor_applications WHERE status = '${InstructorApplicationStatus.PENDING_REVIEW}') AS instructors,
        (SELECT count(*)::int FROM blog_posts p JOIN blog_revisions r ON r.id = p.working_revision_id
          WHERE p.deleted_at IS NULL AND p.archived_at IS NULL AND r.status = 'PENDING_REVIEW') AS articles,
        (SELECT count(*)::int FROM instructor_payouts WHERE status = ${PayoutStatus.PENDING}) AS payouts,
        (SELECT count(DISTINCT f.root_id)::int FROM low_rated r JOIN course_family f ON f.id = r.course_id) AS "lowRatedCourses"
    `);
    return row;
  }
}
