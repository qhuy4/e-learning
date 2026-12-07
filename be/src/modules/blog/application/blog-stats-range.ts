import { BadRequestException } from '@nestjs/common';
import { IsIn, IsOptional, IsString } from 'class-validator';

const PRESETS = ['7d', '30d', '3m', '6m', 'ytd', 'custom'] as const;
type Preset = (typeof PRESETS)[number];
export const BLOG_STATS_ZONE = 'Asia/Ho_Chi_Minh';

export class BlogStatsFilters {
  @IsOptional() @IsIn(PRESETS) range?: Preset = '30d';
  @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string;
}

const DAY_MS = 86_400_000;
const reportingDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: BLOG_STATS_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function isDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-'))
    return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && isoDate(date) === value;
}

function monthsEarlier(today: Date, months: number) {
  const first = new Date(today);
  first.setUTCDate(1);
  first.setUTCMonth(first.getUTCMonth() - months);
  const end = new Date(first);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  first.setUTCDate(Math.min(today.getUTCDate(), end.getUTCDate()));
  return isoDate(first);
}

export function blogStatsRange(filters: BlogStatsFilters, now = new Date()) {
  const today = reportingDate.format(now);
  const todayDate = new Date(today);
  let from: string;
  let to = today;

  switch (filters.range) {
    case 'custom':
      if (
        !isDate(filters.from) ||
        !isDate(filters.to) ||
        filters.from > filters.to ||
        filters.to > today
      ) {
        throw new BadRequestException(
          'Chọn khoảng ngày hợp lệ, không vượt quá ngày hôm nay.',
        );
      }
      from = filters.from;
      to = filters.to;
      break;
    case 'ytd':
      from = `${today.slice(0, 4)}-01-01`;
      break;
    case '3m':
    case '6m':
      from = monthsEarlier(todayDate, filters.range === '3m' ? 3 : 6);
      break;
    default:
      from = isoDate(
        new Date(
          todayDate.getTime() - (filters.range === '7d' ? 6 : 29) * DAY_MS,
        ),
      );
  }

  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;
  const granularity =
    days <= 60 ? 'day' : days <= 185 ? 'week' : days <= 732 ? 'month' : 'year';
  return { from, to, today, granularity } as const;
}
