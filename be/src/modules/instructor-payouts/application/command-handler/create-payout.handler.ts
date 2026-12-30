import { BadRequestException, Inject } from '@nestjs/common';
import { ICommandHandler, CommandHandler, EventBus } from '@nestjs/cqrs';
import { CreatePayoutCommand } from '@/modules/instructor-payouts/application/command/create-payout.command';
import {
  IInstructorPayoutRepository,
  INSTRUCTOR_PAYOUT_REPOSITORY,
} from '@/modules/instructor-payouts/domain/repository/instructor-payout.repository';
import { PayoutCreatedEvent } from '@/modules/instructor-payouts/application/event/payout-events';

@CommandHandler(CreatePayoutCommand)
export class CreatePayoutHandler implements ICommandHandler<CreatePayoutCommand> {
  constructor(
    @Inject(INSTRUCTOR_PAYOUT_REPOSITORY)
    private readonly payoutRepository: IInstructorPayoutRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: CreatePayoutCommand) {
    const { periodStart, periodEnd } = command.data;
    const valid = (date?: string) =>
      typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date;
    if ((periodStart != null || periodEnd != null) &&
        (!valid(periodStart) || !valid(periodEnd) || periodStart! > periodEnd!)) {
      throw new BadRequestException('Khoảng thời gian rút tiền không hợp lệ.');
    }

    const payout = await this.payoutRepository.create(command.data);
    this.eventBus.publish(
      new PayoutCreatedEvent(payout.id, payout.instructorId, payout.totalInstructorAmount, payout.currency),
    );
    return payout;
  }
}
