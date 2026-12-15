import { BadRequestException } from '@nestjs/common';

const MIN_VNPAY_AMOUNT = 10_000;
const MIN_BOOKING_HOURLY_RATE = 40_000;
const MAX_BOOKING_HOURLY_RATE = 1_000_000;

export function assertCoursePrice(price: number) {
  if (!Number.isSafeInteger(price) || (price !== 0 && price < MIN_VNPAY_AMOUNT)) {
    throw new BadRequestException(
      'Giá khóa học phải là 0 ₫ (miễn phí) hoặc từ 10.000 ₫, tính theo số đồng nguyên.',
    );
  }
}

export function assertBookingHourlyRate(rate: number) {
  if (
    !Number.isSafeInteger(rate) ||
    (rate !== 0 && rate < MIN_BOOKING_HOURLY_RATE) ||
    rate > MAX_BOOKING_HOURLY_RATE
  ) {
    throw new BadRequestException(
      'Học phí 1:1 phải là 0 ₫ (miễn phí) hoặc từ 40.000 đến 1.000.000 ₫/giờ, tính theo số đồng nguyên.',
    );
  }
}

export function assertVnpayPaymentAmount(amount: number) {
  if (!Number.isFinite(amount) || amount < MIN_VNPAY_AMOUNT) {
    throw new BadRequestException(
      'VNPay yêu cầu số tiền thanh toán tối thiểu 10.000 ₫. Vui lòng kiểm tra tổng tiền hoặc đổi mã giảm giá.',
    );
  }
}
