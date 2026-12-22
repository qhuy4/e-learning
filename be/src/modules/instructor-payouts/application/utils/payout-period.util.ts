import { getVNDateTimeParts } from '@/common/utils/helper.util';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Chuẩn hoá giá trị createdAt (Date hoặc string) thành chuỗi YYYY-MM-DD theo giờ Việt Nam.
 */
export function toVNDateOnly(
  value: Date | string | null | undefined,
): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return getVNDateTimeParts(date).dateStr;
}

/**
 * Khoảng thời gian của kỳ payout: bao trọn ngày bắt đầu và ngày kết thúc.
 * Chuỗi YYYY-MM-DD được hiểu là ngày theo giờ Việt Nam (UTC+7); chuỗi ISO đầy đủ
 * được giữ nguyên mốc thời gian như trước.
 */
export function resolvePeriodRange(
  periodStart: string,
  periodEnd: string,
): { start: Date; end: Date } {
  const start = DATE_ONLY_PATTERN.test(periodStart)
    ? new Date(`${periodStart}T00:00:00+07:00`)
    : new Date(periodStart);
  const end = DATE_ONLY_PATTERN.test(periodEnd)
    ? new Date(`${periodEnd}T23:59:59.999+07:00`)
    : new Date(periodEnd);
  if (!DATE_ONLY_PATTERN.test(periodEnd)) {
    end.setHours(23, 59, 59, 999);
  }
  return { start, end };
}
