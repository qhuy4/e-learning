import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { GetInstructorRevenueSummaryQuery } from '@/modules/instructors/application/query/get-instructor-revenue-summary.query';
import { InstructorProfileTypeOrmEntity } from '@/modules/instructors/infrastructure/entity/instructor-profile.orm.entity';
import { paidCourseSales, payoutBalance, validRevenueSplit } from '@/modules/instructor-payouts/application/instructor-revenue.sql';

@QueryHandler(GetInstructorRevenueSummaryQuery)
export class GetInstructorRevenueSummaryHandler
  implements IQueryHandler<GetInstructorRevenueSummaryQuery>
{
  constructor(
    @InjectRepository(InstructorProfileTypeOrmEntity)
    private readonly profileRepo: Repository<InstructorProfileTypeOrmEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async execute({ userId }: GetInstructorRevenueSummaryQuery) {
    const [profile, [totals], [available]] = await Promise.all([
      this.profileRepo.findOne({ where: { userId } }),
      this.dataSource.query(
        `WITH sales AS (
           ${paidCourseSales}
         ), revenue AS (
           SELECT gross, instructor_amount FROM sales
           UNION ALL
           SELECT rs.gross_amount, rs.instructor_amount FROM revenue_splits rs
           WHERE rs.instructor_id = $1 AND rs.booking_id IS NOT NULL AND ${validRevenueSplit}
         )
         SELECT COALESCE(SUM(gross), 0) AS gross,
                COALESCE(SUM(instructor_amount), 0) AS net,
                COUNT(*) FILTER (WHERE instructor_amount IS NULL)::int AS unallocated
         FROM revenue`,
        [userId],
      ),
      this.dataSource.query(payoutBalance, [userId, null, null, null]),
    ]);

    return {
      totalEarned: Number(totals.net),
      pendingPayout: Number(available?.net ?? 0),
      revenueSharePct: Number(profile?.revenueSharePct ?? 70),
      totalStudents: profile?.totalStudents ?? 0,
      avgRating: profile?.avgRating ?? 0,
      totalRevenue: Number(totals.gross),
      unallocatedSales: totals.unallocated,
    };
  }
}
