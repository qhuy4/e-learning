import { ICommandHandler, CommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { UpdatePayoutStatusCommand } from '@/modules/instructor-payouts/application/command/update-payout-status.command';
import {
  IInstructorPayoutRepository,
  INSTRUCTOR_PAYOUT_REPOSITORY,
} from '@/modules/instructor-payouts/domain/repository/instructor-payout.repository';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { PayoutStatus } from '@/modules/instructor-payouts/domain/enum/payout-status.enum';
import { PayoutStatusChangedEvent } from '@/modules/instructor-payouts/application/event/payout-events';

@CommandHandler(UpdatePayoutStatusCommand)
export class UpdatePayoutStatusHandler implements ICommandHandler<UpdatePayoutStatusCommand> {
  constructor(
    @Inject(INSTRUCTOR_PAYOUT_REPOSITORY)
    private readonly payoutRepository: IInstructorPayoutRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: UpdatePayoutStatusCommand) {
    const { id, status, transactionRef, paidAt, note } = command.data;

    const existing = await this.payoutRepository.findById(id);
    if (!existing) {
      throw new AppException(ErrorCode.PAYOUT_NOT_FOUND, 404);
    }

    if (existing.status === PayoutStatus.PAID) {
      throw new AppException(ErrorCode.PAYOUT_ALREADY_PROCESSED, 400);
    }

    const result = await this.payoutRepository.updateStatus(id, {
      status,
      transactionRef,
      paidAt: paidAt ? new Date(paidAt) : undefined,
      note,
    });

    if (!result) throw new AppException(ErrorCode.PAYOUT_NOT_FOUND, 404);
    this.eventBus.publish(
      new PayoutStatusChangedEvent(
        Number(id),
        result.instructorId,
        Number(status),
        note ?? null,
      ),
    );

    return result;
  }
}
