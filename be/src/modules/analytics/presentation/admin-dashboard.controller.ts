import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { Role } from '@/common/enum/role.enum';
import { GetAdminDashboardQuery } from '../application/query/get-admin-dashboard.query';

@Controller('admin/dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminDashboardController {
  constructor(private readonly queries: QueryBus) {}

  @Get('stats')
  getStats(@Query('from') from?: string, @Query('to') to?: string) {
    return this.queries.execute(new GetAdminDashboardQuery(from, to));
  }
}
