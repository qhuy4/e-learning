import { BadRequestException, NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Max, Min } from 'class-validator';
import { DataSource } from 'typeorm';

export class AdminCourseStatsDto {
  @IsOptional() @IsDateString({ strict: true }) from?: string;
  @IsOptional() @IsDateString({ strict: true }) to?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) stars?: number;
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  page?: number;
}

export class GetAdminCourseStatsQuery {
  constructor(
    readonly courseId: string,
    readonly filters: AdminCourseStatsDto,
  ) {}
}

const within = (column: string) =>
  `AND ($2::date IS NULL OR ${column} >= $2::date)
   AND ($3::date IS NULL OR ${column} < $3::date + INTERVAL '1 day')`;

@QueryHandler(GetAdminCourseStatsQuery)
export class GetAdminCourseStatsHandler implements IQueryHandler<GetAdminCourseStatsQuery> {
  constructor(private readonly db: DataSource) {}

  async execute({ courseId, filters }: GetAdminCourseStatsQuery) {
    const { from, to, stars, page = 1 } = filters;
    if (!/^[1-9]\d{0,17}$/.test(courseId))
      throw new BadRequestException('Mã khóa học không hợp lệ.');
    if (
      [from, to].some((date) => date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) ||
      (from && to && from > to)
    )
      throw new BadRequestException('Khoảng ngày không hợp lệ.');
    const [course] = await this.db.query(
      'SELECT id FROM courses WHERE id=$1 AND deleted_at IS NULL',
      [courseId],
    );
    if (!course) throw new NotFoundException('Không tìm thấy khóa học.');

    const args = [courseId, from ?? null, to ?? null];
    const reviewWhere = `r.course_id=$1 AND r.deleted_at IS NULL AND r.rating BETWEEN 1 AND 5 ${within('r.created_at')}`;
    const reviewFilter = `${reviewWhere} AND ($4::smallint IS NULL OR r.rating=$4)`;
    const reviewArgs = [...args, stars ?? null];
    const limit = 10;
    const [[students], [sales], ratings, [reviewCount], items] =
      await Promise.all([
        this.db.query(
          `SELECT COUNT(DISTINCT user_id)::int AS "studentCount",
        COUNT(DISTINCT user_id) FILTER (WHERE status=2 OR progress >= 100)::int AS completed,
        COUNT(DISTINCT user_id) FILTER (WHERE TRUE ${within('COALESCE(enrolled_at, created_at)')})::int AS "newStudentsInPeriod"
        FROM enrollments WHERE course_id=$1 AND deleted_at IS NULL AND status IN (1,2)`,
          args,
        ),
        this.db.query(
          `SELECT COALESCE(SUM(oi.final_price),0)::numeric AS revenue,
        COUNT(DISTINCT o.id) FILTER (WHERE oi.final_price > 0)::int AS purchases
        FROM order_items oi JOIN orders o ON o.id=oi.order_id
        WHERE oi.course_id=$1 AND o.status::text IN ('3','PAID')
        ${within('COALESCE(o.paid_at, o.created_at)')}`,
          args,
        ),
        this.db.query(
          `SELECT r.rating, COUNT(*)::int AS count FROM reviews r WHERE ${reviewWhere} AND (r.status = 1 OR r.status IS NULL) GROUP BY r.rating`,
          args,
        ),
        this.db.query(
          `SELECT COUNT(*)::int AS total FROM reviews r WHERE ${reviewFilter}`,
          reviewArgs,
        ),
        this.db.query(
          `SELECT r.id::text, r.rating, r.comment, r.status, r.created_at AS "createdAt",
          u.name AS "studentName"
        FROM reviews r LEFT JOIN users u ON u.id=r.user_id WHERE ${reviewFilter}
        ORDER BY r.created_at DESC NULLS LAST, r.id DESC LIMIT $5 OFFSET $6`,
          [...reviewArgs, limit, (page - 1) * limit],
        ),
      ]);
    const distribution = [5, 4, 3, 2, 1].map((rating) => ({
      rating,
      count: Number(
        ratings.find((row) => Number(row.rating) === rating)?.count ?? 0,
      ),
    }));
    const ratingCount = distribution.reduce((sum, row) => sum + row.count, 0);
    const ratingTotal = distribution.reduce(
      (sum, row) => sum + row.rating * row.count,
      0,
    );
    return {
      studentCount: Number(students.studentCount),
      newStudentsInPeriod: Number(students.newStudentsInPeriod),
      completed: Number(students.completed),
      completionRate: students.studentCount
        ? (100 * students.completed) / students.studentCount
        : 0,
      revenue: Number(sales.revenue),
      purchases: Number(sales.purchases),
      averageRating: ratingCount ? ratingTotal / ratingCount : null,
      ratingCount,
      distribution,
      reviews: { items, total: Number(reviewCount.total), page, limit },
    };
  }
}
