import { BadRequestException } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { Repository } from 'typeorm';
import { InstructorProfileTypeOrmEntity } from '@/modules/instructors/infrastructure/entity/instructor-profile.orm.entity';
import { IPayoutAccountRepository } from '../domain/repository/payout-account.repository';
import { IInstructorPayoutRepository } from '../domain/repository/instructor-payout.repository';
import { IRevenueSplitRepository } from '../domain/repository/revenue-split.repository';
import { InstructorPayoutController } from './instructor-payout.controller';

describe('Instructor payout eligibility errors', () => {
  it('rejects an empty revenue balance as a business validation error without creating a payout', async () => {
    const profiles = { findOne: jest.fn().mockResolvedValue({ id: 12 }) };
    const accounts = {
      findById: jest.fn().mockResolvedValue({ instructorProfileId: 12 }),
    };
    const revenue = {
      findAll: jest.fn().mockResolvedValue({ data: [] }),
    };
    const bus = { execute: jest.fn() };
    const controller = new InstructorPayoutController(
      profiles as unknown as Repository<InstructorProfileTypeOrmEntity>,
      accounts as unknown as IPayoutAccountRepository,
      {} as IInstructorPayoutRepository,
      revenue as unknown as IRevenueSplitRepository,
      bus as unknown as CommandBus,
    );
    const error = await controller
      .requestWithdrawal(7, { payoutAccountId: 27 })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).message).toContain('chưa có doanh thu');
    expect(bus.execute).not.toHaveBeenCalled();
  });

  it('derives the payout period from Date createdAt values (newest-first result)', async () => {
    const profiles = { findOne: jest.fn().mockResolvedValue({ id: 12 }) };
    const accounts = {
      findById: jest.fn().mockResolvedValue({ instructorProfileId: 12 }),
    };
    const revenue = {
      findAll: jest.fn().mockResolvedValue({
        data: [
          { id: 2, createdAt: new Date('2026-12-17T03:00:00+07:00') },
          { id: 1, createdAt: new Date('2026-12-10T03:00:00+07:00') },
        ],
      }),
    };
    const bus = { execute: jest.fn().mockResolvedValue({ id: 99 }) };
    const controller = new InstructorPayoutController(
      profiles as unknown as Repository<InstructorProfileTypeOrmEntity>,
      accounts as unknown as IPayoutAccountRepository,
      {} as IInstructorPayoutRepository,
      revenue as unknown as IRevenueSplitRepository,
      bus as unknown as CommandBus,
    );
    await controller.requestWithdrawal(7, { payoutAccountId: 27 });

    expect(bus.execute).toHaveBeenCalledTimes(1);
    const command = bus.execute.mock.calls[0][0] as {
      data: { instructorId: number; periodStart: string; periodEnd: string };
    };
    // Payout + revenue_splits dùng user id; account mới dùng profile id.
    expect(command.data.instructorId).toBe(7);
    expect(command.data.periodStart).toBe('2026-12-10');
    expect(command.data.periodEnd).toBe('2026-12-17');
  });
});
