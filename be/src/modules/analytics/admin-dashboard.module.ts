import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { AdminDashboardController } from '@/modules/analytics/presentation/admin-dashboard.controller';
import { GetAdminDashboardHandler } from './application/query-handler/get-admin-dashboard.handler';
import { AdminDashboardRepository } from './infrastructure/admin-dashboard.repository';

@Module({
  imports: [CqrsModule],
  controllers: [AdminDashboardController],
  providers: [GetAdminDashboardHandler, AdminDashboardRepository],
})
export class AdminDashboardModule {}
