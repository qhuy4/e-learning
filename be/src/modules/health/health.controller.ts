import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';

// Health endpoint cho Docker HEALTHCHECK + smoke test deploy.
// Timebox 3s chủ động: DB treo thì fail nhanh thay vì chờ socket timeout,
// vì healthcheck của container chỉ cho phép 5s.
@Controller('health')
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  async check() {
    const dbUp = await Promise.race([
      this.dataSource
        .query('SELECT 1')
        .then(() => true)
        .catch(() => false),
      new Promise<false>((resolve) => setTimeout(() => resolve(false), 3000)),
    ]);

    if (!dbUp) {
      throw new ServiceUnavailableException('Database unavailable');
    }

    return {
      status: 'ok',
      db: 'up',
      version: process.env.RELEASE_SHA ?? 'local',
      uptimeSec: Math.round(process.uptime()),
    };
  }
}
