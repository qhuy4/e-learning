import { Inject } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { DataSource } from 'typeorm';
import { FILE_STORAGE, FileStorage } from '@/common/storage/domain/interface/file-storage.interface';
import { resolveSignedUrl } from '@/modules/courses/presentation/dto/course-response.dto';
import { GetInstructorRevenueByCourseQuery } from '@/modules/instructors/application/query/get-instructor-revenue-by-course.query';
import { paidCourseSales } from '@/modules/instructor-payouts/application/instructor-revenue.sql';

@QueryHandler(GetInstructorRevenueByCourseQuery)
export class GetInstructorRevenueByCourseHandler
  implements IQueryHandler<GetInstructorRevenueByCourseQuery>
{
  constructor(
    private readonly dataSource: DataSource,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  async execute({ userId, page, limit }: GetInstructorRevenueByCourseQuery) {
    const base = `WITH sales AS (${paidCourseSales})
      SELECT c.id AS "courseId", c.title AS "courseTitle", c.thumbnail AS "courseThumbnail",
             COUNT(*)::int AS "enrollmentCount", SUM(s.gross) AS "totalRevenue",
             COALESCE(SUM(s.instructor_amount), 0) AS "instructorShare",
             ROUND(100 * SUM(s.instructor_amount) / NULLIF(SUM(s.gross) FILTER
               (WHERE s.instructor_amount IS NOT NULL), 0), 2) AS "revenueSharePct"
      FROM sales s JOIN courses c ON c.id = s.course_id
      GROUP BY c.id, c.title, c.thumbnail`;
    const [rows, [count]] = await Promise.all([
      this.dataSource.query(
        base + ' ORDER BY "totalRevenue" DESC, c.id LIMIT $2 OFFSET $3',
        [userId, limit, (page - 1) * limit],
      ),
      this.dataSource.query(`SELECT COUNT(*)::int AS total FROM (${base}) courses`, [userId]),
    ]);

    return {
      data: await Promise.all(rows.map(async (row) => ({
        ...row,
        courseThumbnail: await resolveSignedUrl(row.courseThumbnail, this.storage),
        totalRevenue: Number(row.totalRevenue),
        instructorShare: Number(row.instructorShare),
        revenueSharePct: row.revenueSharePct == null ? null : Number(row.revenueSharePct),
      }))),
      meta: { page, limit, total: count.total, totalPages: Math.ceil(count.total / limit) },
    };
  }
}
