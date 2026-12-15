import { BadRequestException } from '@nestjs/common';
import { getVNDateTimeParts } from '@/common/utils/helper.util';

const DAY = 86_400_000;
const MAX_DAYS = 366;
const dateString = (timestamp: number) =>
  new Date(timestamp).toISOString().slice(0, 10);

function parseDate(value: string): number {
  const time = Date.parse(value + 'T00:00:00Z');
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(time) ||
    dateString(time) !== value
  ) {
    throw new BadRequestException(
      'Ngày thống kê phải đúng định dạng YYYY-MM-DD.',
    );
  }
  return time;
}

export function adminDashboardPeriod(
  from?: string,
  to?: string,
  today = getVNDateTimeParts().dateStr,
) {
  if ((from === undefined) !== (to === undefined)) {
    throw new BadRequestException(
      'Vui lòng chọn cả ngày bắt đầu và ngày kết thúc.',
    );
  }
  const last = parseDate(to ?? today);
  const first = from === undefined ? last - 29 * DAY : parseDate(from);
  const days = (last - first) / DAY + 1;
  if (
    days < 1 ||
    days > MAX_DAYS ||
    last > parseDate(today) ||
    first < Date.UTC(1900, 0, 1)
  ) {
    throw new BadRequestException(
      'Chọn khoảng ngày hợp lệ, tối đa 366 ngày và không vượt quá hôm nay.',
    );
  }

  return {
    from: dateString(first),
    to: dateString(last),
    previousFrom: dateString(first - days * DAY),
    previousTo: dateString(first - DAY),
    bucketDays: days <= 45 ? 1 : 7,
  };
}

export type AdminDashboardPeriod = ReturnType<typeof adminDashboardPeriod>;
