import { assertBookingHourlyRate, assertCoursePrice } from './vnd-pricing';

describe('VND prices', () => {
  it.each([-1, 1, 9_999, 10_000.5])('rejects the course price %s', (price) => {
    expect(() => assertCoursePrice(price)).toThrow('10.000');
  });

  it.each([0, 10_000, 10_001])('accepts the course price %s', (price) => {
    expect(() => assertCoursePrice(price)).not.toThrow();
  });

  it.each([1, 39_999, 40_000.5, 1_000_001])('rejects the hourly rate %s', (rate) => {
    expect(() => assertBookingHourlyRate(rate)).toThrow('40.000');
  });

  it.each([0, 40_000, 40_001, 1_000_000])('accepts the hourly rate %s', (rate) => {
    expect(() => assertBookingHourlyRate(rate)).not.toThrow();
  });
});
