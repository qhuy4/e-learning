import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { DeleteBookingCommand } from '@/modules/bookings/application/command/delete-booking.command';
import { BookingRepository } from '@/modules/bookings/infrastructure/repository/booking.repository';
import { CheckoutTransaction } from '@/common/database/checkout-transaction';
import { lockBookingForManualChange } from '../../infrastructure/repository/booking-slot';

@CommandHandler(DeleteBookingCommand)
export class DeleteBookingHandler implements ICommandHandler<DeleteBookingCommand> {
  constructor(
    private readonly bookingRepository: BookingRepository,
    private readonly checkout: CheckoutTransaction,
  ) {}

  async execute(command: DeleteBookingCommand) {
    await this.checkout.run(async (manager) => {
      await lockBookingForManualChange(manager, command.id);
      if (!(await this.bookingRepository.findById(command.id))) {
        throw new AppException(
          ErrorCode.BOOKING_NOT_FOUND,
          HttpStatus.NOT_FOUND,
        );
      }
      await this.bookingRepository.delete(command.id);
    });
  }
}
