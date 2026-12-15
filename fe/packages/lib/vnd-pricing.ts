const MIN_VNPAY_AMOUNT = 10_000;
const MIN_BOOKING_HOURLY_RATE = 40_000;
export const MAX_BOOKING_HOURLY_RATE = 1_000_000;

export const COURSE_PRICE_MESSAGE = "Nhập 0 ₫ để mở khóa học miễn phí, hoặc nhập giá từ 10.000 ₫.";
export const BOOKING_HOURLY_RATE_MESSAGE = "Nhập 0 ₫ để nhận lịch miễn phí, hoặc nhập từ 40.000 đến 1.000.000 ₫/giờ.";
export const VNPAY_AMOUNT_MESSAGE = "VNPay yêu cầu thanh toán tối thiểu 10.000 ₫. Vui lòng kiểm tra tổng tiền hoặc đổi mã giảm giá.";

export function isValidCoursePrice(price: number) {
  return Number.isSafeInteger(price) && (price === 0 || price >= MIN_VNPAY_AMOUNT);
}

export function isValidBookingHourlyRate(rate: number) {
  return Number.isSafeInteger(rate) && (
    rate === 0 || (rate >= MIN_BOOKING_HOURLY_RATE && rate <= MAX_BOOKING_HOURLY_RATE)
  );
}

export function isValidVnpayCheckoutAmount(amount: number) {
  return amount === 0 || (Number.isFinite(amount) && amount >= MIN_VNPAY_AMOUNT);
}
