import { blogStatsRange } from './blog-stats-range';

describe('blogStatsRange', () => {
  const now = new Date('2026-03-30T17:19:00Z');

  it('defaults to the last 30 dates in Vietnam, including today', () => {
    expect(blogStatsRange({}, now)).toEqual({
      from: '2026-03-02',
      to: '2026-03-31',
      today: '2026-03-31',
      granularity: 'day',
    });
    expect(blogStatsRange({ range: '7d' }, now).from).toBe('2026-03-25');
  });

  it('clamps rolling month presets and handles the local calendar year', () => {
    expect(blogStatsRange({ range: '3m' }, now).from).toBe('2025-12-31');
    expect(blogStatsRange({ range: '6m' }, now).from).toBe('2025-09-30');
    expect(
      blogStatsRange({ range: 'ytd' }, new Date('2025-12-31T17:00:00Z')).from,
    ).toBe('2026-01-01');
  });

  it('allows one day and rejects invalid, reversed and future ranges', () => {
    expect(
      blogStatsRange(
        { range: 'custom', from: '2026-03-31', to: '2026-03-31' },
        now,
      ).granularity,
    ).toBe('day');
    for (const [from, to] of [
      ['2026-02-29', '2026-03-01'],
      ['2026-03-20', '2026-03-19'],
      ['2026-03-20', '2026-04-01'],
      [undefined, '2026-03-01'],
    ])
      expect(() =>
        blogStatsRange({ range: 'custom', from, to }, now),
      ).toThrow();
  });
});
