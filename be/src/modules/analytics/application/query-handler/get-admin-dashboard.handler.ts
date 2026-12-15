import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  AdminDashboardRepository,
  type AdminDashboardOverview,
  type AdminDashboardWorkQueue,
} from '../../infrastructure/admin-dashboard.repository';
import {
  adminDashboardPeriod,
  type AdminDashboardPeriod,
} from '../admin-dashboard-period';
import { GetAdminDashboardQuery } from '../query/get-admin-dashboard.query';

@QueryHandler(GetAdminDashboardQuery)
export class GetAdminDashboardHandler implements IQueryHandler<GetAdminDashboardQuery> {
  constructor(private readonly dashboard: AdminDashboardRepository) {}

  async execute({ from, to }: GetAdminDashboardQuery): Promise<
    AdminDashboardOverview & {
      period: AdminDashboardPeriod;
      work: AdminDashboardWorkQueue;
    }
  > {
    const period = adminDashboardPeriod(from, to);
    const [overview, work] = await Promise.all([
      this.dashboard.overview(period),
      this.dashboard.workQueue(),
    ]);
    return { period, ...overview, work };
  }
}
