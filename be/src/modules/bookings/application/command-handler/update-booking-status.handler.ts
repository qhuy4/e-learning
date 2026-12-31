import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { HttpStatus, Logger } from '@nestjs/common';
import { renderEmail } from '@/common/utils/email-template.util';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';
import { UpdateBookingStatusCommand } from '@/modules/bookings/application/command/update-booking-status.command';
import { BookingRepository } from '@/modules/bookings/infrastructure/repository/booking.repository';
import { CheckoutTransaction } from '@/common/database/checkout-transaction';
import { lockBookingForManualChange } from '../../infrastructure/repository/booking-slot';
import { MeetingRoomStatus } from '@/modules/bookings/domain/enum/meeting-room-status.enum';
import { BookingStatusEnum } from '@/modules/bookings/domain/enum/booking-status.enum';
import { BookingPaymentStatus } from '@/modules/bookings/domain/enum/booking-payment-status.enum';
import { MeetingRoomRepositoryImpl } from '@/modules/meeting-room/infrastructure/repository/meeting-room.repository';
import { CouponOrmEntity } from '@/modules/coupons/infrastructure/entity/coupon.orm-entity';
import { CouponType } from '@/modules/coupons/domain/enum/coupon-type.enum';
import { CouponScope } from '@/modules/coupons/domain/enum/coupon-scope.enum';
import { CouponOwnerType } from '@/modules/coupons/domain/enum/coupon-owner-type.enum';
import { MailService } from '@/modules/auth/services/mail.service';
import { BookingStatusChangedEvent } from '@/modules/bookings/application/event/booking-events';

const VALID_TRANSITIONS: Record<number, number[]> = {
  [BookingStatusEnum.CANCELLED]: [],
  [BookingStatusEnum.PENDING]: [
    BookingStatusEnum.CONFIRMED,
    BookingStatusEnum.CANCELLED,
  ],
  [BookingStatusEnum.CONFIRMED]: [BookingStatusEnum.CANCELLED],
};

@CommandHandler(UpdateBookingStatusCommand)
export class UpdateBookingStatusHandler implements ICommandHandler<UpdateBookingStatusCommand> {
  private readonly logger = new Logger(UpdateBookingStatusHandler.name);

  constructor(
    private readonly checkout: CheckoutTransaction,
    private readonly bookingRepository: BookingRepository,
    private readonly meetingRoomRepository: MeetingRoomRepositoryImpl,
    private readonly mailService: MailService,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: UpdateBookingStatusCommand) {
    const result = await this.checkout.run(async (manager) => {
      await lockBookingForManualChange(manager, command.id);
      const booking = await this.bookingRepository.findById(command.id);

      if (!booking) {
        throw new AppException(
          ErrorCode.BOOKING_NOT_FOUND,
          HttpStatus.NOT_FOUND,
        );
      }

      const allowed = VALID_TRANSITIONS[booking.status] ?? [];

      if (!allowed.includes(command.status)) {
        throw new AppException(
          ErrorCode.BOOKING_INVALID_STATUS_TRANSITION,
          HttpStatus.BAD_REQUEST,
        );
      }

      if (
        command.status === BookingStatusEnum.CONFIRMED &&
        booking.paymentStatus !== BookingPaymentStatus.PAID
      ) {
        throw new AppException(
          ErrorCode.VALIDATION_ERROR,
          HttpStatus.BAD_REQUEST,
        );
      }

      const updatedBooking = await this.bookingRepository.updateStatus(
        command.id,
        command.status,
        manager,
      );

      if (command.status === BookingStatusEnum.CONFIRMED) {
        await this.meetingRoomRepository.create(
          {
            bookingId: command.id,
            roomId: `booking-${command.id}`,
            status: MeetingRoomStatus.WAITING,
          },
          manager,
        );
      }

      let voucherCode: string | null = null;
      let voucherMinutes: number | null = null;
      if (
        command.rejectedByInstructor &&
        command.status === BookingStatusEnum.CANCELLED
      ) {
        voucherCode = `REBOOK${booking.id}`;
        voucherMinutes = this.durationMinutes(
          booking.startTime,
          booking.endTime,
        );
        const coupons = manager.getRepository(CouponOrmEntity);
        const existing = await coupons.findOne({
          where: { code: voucherCode },
        });
        if (!existing) {
          await coupons.save(
            coupons.create({
              createdBy: String(booking.instructorId),
              code: voucherCode,
              discountType: CouponType.PERCENTAGE,
              discountValue: '100',
              minOrderAmount: '0',
              maxDiscountAmount: null,
              usageLimit: 1,
              usageLimitPerUser: 1,
              usedCount: 0,
              scope: CouponScope.ALL,
              couponOwnerType: CouponOwnerType.INSTRUCTOR,
              isActive: true,
              validFrom: new Date(),
              validUntil: null,
              description: `Voucher 100% cho booking tối đa ${voucherMinutes} phút`,
              recipientUserId: String(booking.studentId),
              maxBookingMinutes: voucherMinutes,
            }),
          );
        }
      }

      return {
        updatedBooking,
        voucherCode,
        voucherMinutes,
        studentEmail: booking.studentEmail,
        booking,
      };
    });

    if (result.voucherCode && result.voucherMinutes) {
      try {
        await this.mailService.sendHtml(
          result.studentEmail,
          'Voucher 100% cho lần booking tiếp theo',
          renderEmail({
            section: 'Lịch học',
            title: 'Giảng viên đã từ chối lịch học',
            message:
              'PiEMind gửi bạn voucher giảm 100% cho lần đặt lịch tiếp theo.',
            detail: {
              type: 'voucher',
              label: 'Mã voucher',
              value: result.voucherCode,
            },
            note: `Voucher áp dụng cho buổi học tối đa ${result.voucherMinutes} phút. Bạn có thể đặt thời lượng ngắn hơn, nhưng không thể dùng cho buổi học dài hơn.`,
          }),
        );
      } catch (error) {
        this.logger.warn(
          `Voucher ${result.voucherCode} đã tạo nhưng gửi email thất bại: ${(error as Error).message}`,
        );
      }
    }

    this.eventBus.publish(
      new BookingStatusChangedEvent(
        Number(result.booking.id),
        Number(result.booking.studentId),
        Number(result.booking.instructorId),
        command.status as BookingStatusEnum,
        String(result.booking.bookingDate),
        String(result.booking.startTime),
      ),
    );

    return result.updatedBooking;
  }

  private durationMinutes(startTime: string, endTime: string): number {
    const toMinutes = (value: string) => {
      const [hours, minutes] = value.split(':').map(Number);
      return hours * 60 + minutes;
    };
    return toMinutes(endTime) - toMinutes(startTime);
  }
}
