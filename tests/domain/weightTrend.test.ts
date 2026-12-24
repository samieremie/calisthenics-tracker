import {
  compareMonth,
  compareWeek,
  computeTrend,
  rangeStart,
  splitAtGaps,
} from '@/domain/weightTrend';

const entry = (localDate: string, weightKg: number) => ({ localDate, weightKg });

describe('computeTrend', () => {
  it('returns nothing for no entries', () => {
    expect(computeTrend([])).toEqual([]);
  });

  it('uses the value itself for a single entry', () => {
    expect(computeTrend([entry('2026-03-01', 70)])[0].trendKg).toBe(70);
  });

  it('averages the 7 calendar days ending on each date', () => {
    const trend = computeTrend([
      entry('2026-03-01', 70),
      entry('2026-03-07', 72), // day 7: the 1st is still inside
      entry('2026-03-08', 74), // the 1st has now dropped out
    ]);
    expect(trend.map((t) => t.trendKg)).toEqual([70, 71, 73]);
  });

  it('averages only entries that exist, not missing days', () => {
    const trend = computeTrend([entry('2026-03-01', 70), entry('2026-03-03', 80)]);
    expect(trend[1].trendKg).toBe(75);
  });

  it('resets after a gap instead of carrying old weights forward', () => {
    const trend = computeTrend([entry('2026-03-01', 70), entry('2026-04-01', 90)]);
    expect(trend[1].trendKg).toBe(90);
  });

  it('sorts its input', () => {
    const trend = computeTrend([entry('2026-03-03', 80), entry('2026-03-01', 70)]);
    expect(trend.map((t) => t.localDate)).toEqual(['2026-03-01', '2026-03-03']);
  });

  it('counts calendar days correctly across daylight saving changes', () => {
    // Clocks change on 2026-03-29 in Europe and 2026-03-08 in the US.
    const trend = computeTrend([
      entry('2026-03-02', 70),
      entry('2026-03-09', 80),
      entry('2026-03-23', 60),
      entry('2026-03-30', 90),
    ]);
    expect(trend.map((t) => t.trendKg)).toEqual([70, 80, 60, 90]);
  });
});

describe('splitAtGaps', () => {
  it('keeps a gap of exactly 14 days joined', () => {
    const points = [entry('2026-03-01', 70), entry('2026-03-15', 71)];
    expect(splitAtGaps(points)).toHaveLength(1);
  });

  it('breaks the line on a gap of more than 14 days', () => {
    const points = [
      entry('2026-03-01', 70),
      entry('2026-03-02', 70),
      entry('2026-03-17', 71),
      entry('2026-03-18', 71),
    ];
    expect(splitAtGaps(points).map((s) => s.length)).toEqual([2, 2]);
  });

  it('handles empty input and a single point', () => {
    expect(splitAtGaps([])).toEqual([]);
    expect(splitAtGaps([entry('2026-03-01', 70)])).toHaveLength(1);
  });
});

describe('rangeStart', () => {
  it('includes today in the day count', () => {
    expect(rangeStart('30d', '2026-03-31')).toBe('2026-03-02');
    expect(rangeStart('90d', '2026-12-24')).toBe('2026-09-26');
    expect(rangeStart('1y', '2026-12-24')).toBe('2025-12-25');
    expect(rangeStart('all', '2026-12-24')).toBeNull();
  });
});

describe('compareWeek', () => {
  // 2026-12-24 is a Thursday. A Monday-start week began on the 21st, a Sunday-start one on the 20th.
  const entries = [
    entry('2026-12-14', 80), // last Monday
    entry('2026-12-17', 82), // last Thursday: same point in the week
    entry('2026-12-18', 100), // last Friday: after the same point, so excluded
    entry('2026-12-20', 90), // this Sunday
    entry('2026-12-21', 70), // this Monday
    entry('2026-12-24', 72), // today
  ];

  it('compares against the same span of last week', () => {
    const result = compareWeek(entries, '2026-12-24', 'monday');
    expect(result.average).toBe(71);
    expect(result.previousAverage).toBe(81);
    expect(result.delta).toBe(-10);
  });

  it('follows the week start setting', () => {
    const result = compareWeek(entries, '2026-12-24', 'sunday');
    expect(result.average).toBe(232 / 3);
    expect(result.previousAverage).toBe(81); // Sun 13th to Thu 17th
  });

  it('has no delta when either period is empty', () => {
    expect(compareWeek([entry('2026-12-24', 70)], '2026-12-24', 'monday')).toEqual({
      average: 70,
      previousAverage: null,
      delta: null,
    });
    expect(compareWeek([entry('2026-12-14', 70)], '2026-12-24', 'monday').delta).toBeNull();
  });

  it('works across a year boundary', () => {
    const result = compareWeek(
      [entry('2026-12-28', 70), entry('2027-01-04', 72)],
      '2027-01-04',
      'monday',
    );
    expect(result.delta).toBe(2);
  });
});

describe('compareMonth', () => {
  it('compares against the same span of last month', () => {
    const result = compareMonth(
      [
        entry('2026-11-10', 80),
        entry('2026-11-24', 82),
        entry('2026-11-25', 100), // after the same point in the month, so excluded
        entry('2026-12-05', 70),
      ],
      '2026-12-24',
    );
    expect(result.average).toBe(70);
    expect(result.previousAverage).toBe(81);
    expect(result.delta).toBe(-11);
  });

  it('caps at the end of a shorter month, including a leap day', () => {
    const entries = [entry('2028-02-29', 80), entry('2028-03-31', 70)];
    expect(compareMonth(entries, '2028-03-31').previousAverage).toBe(80);
    const notLeap = [entry('2027-02-28', 80), entry('2027-03-31', 70)];
    expect(compareMonth(notLeap, '2027-03-31').previousAverage).toBe(80);
  });

  it('reaches back across a year boundary', () => {
    const result = compareMonth([entry('2026-12-01', 80), entry('2027-01-01', 70)], '2027-01-01');
    expect(result.delta).toBe(-10);
  });
});
