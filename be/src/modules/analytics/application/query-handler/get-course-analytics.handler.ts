import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';
import { GetCourseAnalyticsQuery } from '../query/get-course-analytics.query';
import { paidOrder } from '@/modules/instructor-payouts/application/instructor-revenue.sql';

const DAYS: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, '6m': 180, '1y': 365 };

function periodBounds(range: string, from?: string, to?: string): [string | null, string | null] {
  if (range === 'all') return [null, null];
  if (range === 'custom') {
    const valid = (value?: string) => {
      if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const date = new Date(`${value}T00:00:00Z`);
      return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
    };
    if (!valid(from) || !valid(to) || from! > to!) throw new BadRequestException('Khoảng ngày không hợp lệ');
    return [from!, to!];
  }
  if (!Object.hasOwn(DAYS, range)) throw new BadRequestException('Khoảng thời gian không hợp lệ');
  const today = new Date();
  const start = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() - DAYS[range] + 1));
  return [start.toISOString().slice(0, 10), null];
}

@QueryHandler(GetCourseAnalyticsQuery)
export class GetCourseAnalyticsHandler implements IQueryHandler<GetCourseAnalyticsQuery> {
  constructor(private readonly dataSource: DataSource) {}

  async execute(query: GetCourseAnalyticsQuery) {
    const { courseId, instructorId, dateRange } = query;
    const [from, to] = periodBounds(dateRange, query.startDate, query.endDate);
    const course = await this.dataSource.query(
      'SELECT id, instructor_id FROM courses WHERE id = $1 AND deleted_at IS NULL',
      [courseId],
    );
    if (!course.length) throw new NotFoundException('Không tìm thấy khóa học');
    if (Number(course[0].instructor_id) !== Number(instructorId)) throw new ForbiddenException('Bạn không có quyền xem khóa học này');

    const args = [courseId, from, to];
    const [enrollments, lessonRows, quizRows, ratingRows, saleRows, saleTrend, lifetimeSales] = await Promise.all([
      this.dataSource.query(`SELECT COUNT(*)::int AS students,
        COUNT(*) FILTER (WHERE status = 2)::int AS completed,
        COALESCE(ROUND(AVG(progress)::numeric, 1), 0) AS progress
        FROM enrollments WHERE course_id = $1 AND deleted_at IS NULL AND status IN (1, 2)`, [courseId]),
      this.dataSource.query(`SELECT s.id AS "sectionId", s.title AS "sectionTitle", s.position AS "sectionPosition",
        l.id AS "lessonId", l.title, l.type, l.position,
        COUNT(lp.id)::int AS started, COUNT(lp.id) FILTER (WHERE lp.is_completed)::int AS completed
        FROM sections s JOIN lessons l ON l.section_id = s.id AND l.deleted_at IS NULL
        LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.course_id = s.course_id
          AND EXISTS (SELECT 1 FROM enrollments e WHERE e.user_id = lp.user_id AND e.course_id = s.course_id
            AND e.deleted_at IS NULL AND e.status IN (1, 2))
        WHERE s.course_id = $1 AND s.deleted_at IS NULL AND s.is_active = true
        GROUP BY s.id, l.id ORDER BY s.position, l.position, l.id`, [courseId]),
      this.dataSource.query(`SELECT q.id, q.title, l.title AS "lessonTitle", q.passing_score AS "passingScore",
        COUNT(a.id)::int AS attempts, ROUND(AVG(a.score)::numeric, 2) AS "averageScore",
        COUNT(a.id) FILTER (WHERE a.score >= q.passing_score)::int AS passed
        FROM sections s JOIN lessons l ON l.section_id = s.id AND l.deleted_at IS NULL
        JOIN lesson_quizzes lq ON lq.lesson_id = l.id JOIN quizzes q ON q.id = lq.quiz_id
        LEFT JOIN quiz_attempts a ON a.quiz_id = q.id AND a.status = 'SUBMITTED'
          AND EXISTS (SELECT 1 FROM enrollments e WHERE e.user_id = a.user_id AND e.course_id = s.course_id
            AND e.deleted_at IS NULL AND e.status IN (1, 2))
          AND ($2::date IS NULL OR a.submitted_at >= $2::date)
          AND ($3::date IS NULL OR a.submitted_at < $3::date + INTERVAL '1 day')
        WHERE s.course_id = $1 AND s.deleted_at IS NULL AND s.is_active = true
        GROUP BY q.id, l.id, s.position ORDER BY s.position, l.position, q.id`, args),
      this.dataSource.query(`SELECT rating, COUNT(*)::int AS count FROM reviews
        WHERE course_id = $1 AND deleted_at IS NULL GROUP BY rating ORDER BY rating DESC`, [courseId]),
      this.dataSource.query(`SELECT COALESCE(SUM(oi.final_price), 0) AS gross,
        COALESCE(SUM(COALESCE(split.instructor_amount, ROUND(oi.final_price * COALESCE(ip.revenue_share_pct, 70) / 100, 2))), 0) AS income,
        COUNT(*)::int AS sales, COUNT(*) FILTER (WHERE split.id IS NULL)::int AS estimated,
        COUNT(*) FILTER (WHERE COALESCE(o.paid_at, o.created_at) IS NULL)::int AS undated,
        COALESCE(MAX(ip.revenue_share_pct), 70) AS "sharePct"
        FROM order_items oi JOIN orders o ON o.id = oi.order_id
        LEFT JOIN instructor_profiles ip ON ip.user_id = oi.instructor_id
        LEFT JOIN LATERAL (SELECT id, instructor_amount FROM revenue_splits WHERE order_item_id = oi.id ORDER BY id DESC LIMIT 1) split ON true
        WHERE oi.course_id = $1 AND ${paidOrder}
          AND ($2::date IS NULL OR COALESCE(o.paid_at, o.created_at) >= $2::date)
          AND ($3::date IS NULL OR COALESCE(o.paid_at, o.created_at) < $3::date + INTERVAL '1 day')`, args),
      this.dataSource.query(`SELECT TO_CHAR(COALESCE(o.paid_at, o.created_at), 'YYYY-MM-DD') AS date,
        SUM(oi.final_price) AS revenue FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE oi.course_id = $1 AND ${paidOrder}
          AND COALESCE(o.paid_at, o.created_at) IS NOT NULL
          AND ($2::date IS NULL OR COALESCE(o.paid_at, o.created_at) >= $2::date)
          AND ($3::date IS NULL OR COALESCE(o.paid_at, o.created_at) < $3::date + INTERVAL '1 day')
        GROUP BY 1 ORDER BY 1`, args),
      this.dataSource.query(`SELECT COALESCE(SUM(oi.final_price), 0) AS gross FROM order_items oi
        JOIN orders o ON o.id = oi.order_id WHERE oi.course_id = $1 AND ${paidOrder}`, [courseId]),
    ]);
    const student = enrollments[0];
    const totalStudents = Number(student.students);
    const completedStudents = Number(student.completed);
    const sections = new Map<string, { id: string; title: string; position: number; lessons: any[] }>();
    for (const row of lessonRows) {
      const key = String(row.sectionId);
      if (!sections.has(key)) sections.set(key, { id: key, title: row.sectionTitle, position: Number(row.sectionPosition), lessons: [] });
      const started = Number(row.started), completed = Number(row.completed);
      sections.get(key)!.lessons.push({
        lessonId: row.lessonId, title: row.title, type: row.type, position: Number(row.position), sectionId: key,
        totalStarted: started, completed, completionRate: started ? Math.round(completed / started * 1000) / 10 : null,
      });
    }
    const totalReviews = ratingRows.reduce((sum: number, row: any) => sum + Number(row.count), 0);
    const avgRating = totalReviews ? Math.round(ratingRows.reduce((sum: number, row: any) => sum + Number(row.rating) * Number(row.count), 0) / totalReviews * 10) / 10 : 0;
    const sale = saleRows[0];
    return {
      overview: { totalStudents, completionRate: totalStudents ? Math.round(completedStudents / totalStudents * 1000) / 10 : 0, avgRating },
      engagement: { completedStudents, avgProgress: Number(student.progress) },
      sections: [...sections.values()],
      quizzes: quizRows.map((q: any) => ({ ...q, id: String(q.id), passingScore: Number(q.passingScore), attempts: Number(q.attempts), averageScore: q.averageScore === null ? null : Number(q.averageScore), passed: Number(q.passed) })),
      rating: { avgRating, totalReviews, distribution: ratingRows.map((r: any) => ({ rating: Number(r.rating), count: Number(r.count) })) },
      revenue: { totalRevenue: Number(lifetimeSales[0].gross), periodRevenue: Number(sale.gross), income: Number(sale.income), sales: Number(sale.sales), estimated: Number(sale.estimated), undated: Number(sale.undated), sharePct: Number(sale.sharePct), trend: saleTrend.map((r: any) => ({ date: r.date, revenue: Number(r.revenue) })) },
      enrollmentGrowth: { growthRate: null },
    };
  }
}
