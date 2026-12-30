import { BadRequestException } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { Repository } from 'typeorm';
import { InstructorProfileTypeOrmEntity } from '@/modules/instructors/infrastructure/entity/instructor-profile.orm.entity';
import { IPayoutAccountRepository } from '../domain/repository/payout-account.repository';
import { IInstructorPayoutRepository } from '../domain/repository/instructor-payout.repository';
import { InstructorPayoutRepository } from '../infrastructure/repository/instructor-payout.repository';
import { CreatePayoutHandler } from '../application/command-handler/create-payout.handler';
import { CreatePayoutCommand } from '../application/command/create-payout.command';
import { InstructorPayoutController } from './instructor-payout.controller';

describe('Instructor payout eligibility errors', () => {
  function setup() {
    const profiles = { findOne: jest.fn().mockResolvedValue({ id: 12 }) };
    const accounts = { findById: jest.fn().mockResolvedValue({ instructorProfileId: 12 }) };
    const bus = { execute: jest.fn() };
    const controller = new InstructorPayoutController(
      profiles as unknown as Repository<InstructorProfileTypeOrmEntity>,
      accounts as unknown as IPayoutAccountRepository,
      {} as IInstructorPayoutRepository,
      bus as unknown as CommandBus,
    );
    return { controller, bus };
  }

  it('rejects an empty balance before saving or publishing a payout', async () => {
    const { controller, bus } = setup();
    const manager = {
      query: jest.fn().mockResolvedValueOnce([{ user_id: 7, is_active: true }]).mockResolvedValueOnce([]),
      getRepository: jest.fn(),
    };
    const repository = new InstructorPayoutRepository({
      manager: { transaction: (work: (tx: typeof manager) => unknown) => work(manager) },
    } as never, {} as never);
    const events = { publish: jest.fn() };
    const handler = new CreatePayoutHandler(repository, events as never);
    bus.execute.mockImplementation((command: CreatePayoutCommand) => handler.execute(command));

    const request = controller.requestWithdrawal(7, { payoutAccountId: 27 });
    await expect(request).rejects.toBeInstanceOf(BadRequestException);
    await expect(request).rejects.toThrow('chưa có doanh thu');
    expect(manager.getRepository).not.toHaveBeenCalled();
    expect(events.publish).not.toHaveBeenCalled();
  });

  it('uses the user ID and lets the transaction derive the full period', async () => {
    const { controller, bus } = setup();
    await controller.requestWithdrawal(7, { payoutAccountId: 27 });
    expect(bus.execute).toHaveBeenCalledWith(new CreatePayoutCommand({
      instructorId: 7, payoutAccountId: 27, periodStart: undefined, periodEnd: undefined,
    }));
  });
});
