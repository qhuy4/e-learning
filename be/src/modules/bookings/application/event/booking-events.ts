import { BookingStatusEnum } from '@/modules/bookings/domain/enum/booking-status.enum';

export class BookingCreatedEvent {
  constructor(
    public readonly bookingId: number,
    public readonly studentId: number,
    public readonly instructorId: number,
    public readonly bookingDate: string,
    public readonly startTime: string,
    public readonly endTime: string,
  ) {}
}

export class BookingStatusChangedEvent {
  constructor(
    public readonly bookingId: number,
    public readonly studentId: number,
    public readonly instructorId: number,
    public readonly newStatus: BookingStatusEnum,
    public readonly bookingDate: string,
    public readonly startTime: string,
  ) {}
}
