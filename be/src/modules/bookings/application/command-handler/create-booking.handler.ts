import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { BadRequestException, HttpStatus } from '@nestjs/common';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { CreateBookingCommand } from '@/modules/bookings/application/command/create-booking.command';
import { BookingRepository } from '@/modules/bookings/infrastructure/repository/booking.repository';
import { AvailabilityRepository } from '@/modules/bookings/infrastructure/repository/availability.repository';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CheckoutTransaction,
  checkoutRepository,
} from '@/common/database/checkout-transaction';
import { lockBookingDay } from '../../infrastructure/repository/booking-slot';
import { InstructorProfileTypeOrmEntity } from '@/modules/instructors/infrastructure/entity/instructor-profile.orm.entity';
import { BookingCreatedEvent } from '@/modules/bookings/application/event/booking-events';
import { assertBookingHourlyRate } from '@/common/pricing/vnd-pricing';
import { BookingStatusEnum } from '../../domain/enum/booking-status.enum';
import { BookingPaymentStatus } from '../../domain/enum/booking-payment-status.enum';

const MIN_BOOKING_MINUTES = 15;
const BOOKING_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d(?::00)?$/;
const MIDNIGHT_END = /^24:00(?::00)?$/;

function toMin(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function overlaps(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

@CommandHandler(CreateBookingCommand)
export class CreateBookingHandler implements ICommandHandler<CreateBookingCommand> {
  constructor(
    private readonly bookingRepository: BookingRepository,
    private readonly availabilityRepository: AvailabilityRepository,
    @InjectRepository(InstructorProfileTypeOrmEntity)
    private readonly instructorProfiles: Repository<InstructorProfileTypeOrmEntity>,
    private readonly checkout: CheckoutTransaction,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: CreateBookingCommand) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(command.bookingDate)) {
      throw new AppException(
        ErrorCode.VALIDATION_ERROR,
        HttpStatus.BAD_REQUEST,
      );
    }
    return this.checkout.run(async (manager) => {
      await lockBookingDay(manager, command.instructorId, command.bookingDate);
      return this.create(command);
    });
  }

  private async create(command: CreateBookingCommand) {
    const { startTime, endTime } = command;
    if (
      !BOOKING_TIME.test(startTime) ||
      !(BOOKING_TIME.test(endTime) || MIDNIGHT_END.test(endTime))
    ) {
      throw new BadRequestException(
        'Giờ bắt đầu và kết thúc phải hợp lệ, tính theo phút.',
      );
    }
    const startMin = toMin(startTime);
    const endMin = toMin(endTime);
    const duration = endMin - startMin;

    if (duration < MIN_BOOKING_MINUTES) {
      throw new BadRequestException('Buổi học 1:1 phải kéo dài ít nhất 15 phút.');
    }

    const window = await this.availabilityRepository.findInstructorWindow(
      command.instructorId,
      command.bookingDate,
    );

    if (
      !window.available ||
      !window.start ||
      !window.end ||
      startMin < toMin(window.start) ||
      endMin > toMin(window.end)
    ) {
      throw new AppException(
        ErrorCode.AVAILABILITY_CONFLICT,
        HttpStatus.CONFLICT,
      );
    }

    const blocked = window.busy.some((b) =>
      overlaps(startMin, endMin, toMin(b.start), toMin(b.end)),
    );
    if (blocked) {
      throw new AppException(
        ErrorCode.AVAILABILITY_CONFLICT,
        HttpStatus.CONFLICT,
      );
    }

    const overlap = await this.bookingRepository.findOverlap(
      command.instructorId,
      command.bookingDate,
      command.startTime,
      command.endTime,
    );
    if (overlap) {
      throw new AppException(
        ErrorCode.BOOKING_TIME_CONFLICT,
        HttpStatus.CONFLICT,
      );
    }

    const instructorProfile = await checkoutRepository(
      this.instructorProfiles,
    ).findOne({
      where: { userId: command.instructorId },
    });
    const hourlyRate = Number(instructorProfile?.hourlyRate ?? 0);
    assertBookingHourlyRate(hourlyRate);
    const totalAmount = Math.round((hourlyRate * duration) / 60);

    const booking = await this.bookingRepository.create({
      student_id: command.studentId,
      instructor_id: command.instructorId,
      booking_date: command.bookingDate,
      start_time: command.startTime,
      end_time: command.endTime,
      notes: command.notes ?? null,
      status: BookingStatusEnum.PENDING,
      hourly_rate: hourlyRate,
      total_amount: totalAmount,
      payment_status: BookingPaymentStatus.PENDING,
    });

    if (booking?.id) {
      this.checkout.afterCommit(() => {
        this.eventBus.publish(
          new BookingCreatedEvent(
            Number(booking.id),
            Number(command.studentId),
            Number(command.instructorId),
            command.bookingDate,
            command.startTime,
            command.endTime,
          ),
        );
      });
    }

    return booking;
  }
}
