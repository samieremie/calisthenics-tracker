import { endOfMonth, getDate, startOfMonth, startOfWeek, subMonths } from 'date-fns';
import { addDays, daysBetween, parseLocalDate, toLocalDate, type LocalDate } from './dates';

export type WeightPoint = { localDate: LocalDate; weightKg: number };
export type TrendPoint = WeightPoint & { trendKg: number };
export type WeightRange = '30d' | '90d' | '1y' | 'all';
export type WeekStart = 'monday' | 'sunday';

export const TREND_WINDOW_DAYS = 7;
/** Gaps longer than this break the trend line, so it never implies data that wasn't logged. */
export const MAX_TREND_GAP_DAYS = 14;

function sortByDate<T extends { localDate: LocalDate }>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => a.localDate.localeCompare(b.localDate));
}

/** Each entry's trend is the mean of entries in the 7 calendar days ending on that date. */
export function computeTrend(entries: readonly WeightPoint[]): TrendPoint[] {
  const sorted = sortByDate(entries);
  let windowStart = 0;
  let sum = 0;
  return sorted.map((entry, index) => {
    sum += entry.weightKg;
    while (daysBetween(sorted[windowStart].localDate, entry.localDate) >= TREND_WINDOW_DAYS) {
      sum -= sorted[windowStart].weightKg;
      windowStart += 1;
    }
    return { ...entry, trendKg: sum / (index - windowStart + 1) };
  });
}

/** Splits points into runs to draw as separate lines, wherever a gap is too long to bridge. */
export function splitAtGaps<T extends { localDate: LocalDate }>(points: readonly T[]): T[][] {
  const segments: T[][] = [];
  points.forEach((point, index) => {
    const previous = points[index - 1];
    if (previous && daysBetween(previous.localDate, point.localDate) <= MAX_TREND_GAP_DAYS) {
      segments[segments.length - 1].push(point);
    } else {
      segments.push([point]);
    }
  });
  return segments;
}

/** First day shown for a range, or null for all data. */
export function rangeStart(range: WeightRange, today: LocalDate): LocalDate | null {
  switch (range) {
    case '30d':
      return addDays(today, -29);
    case '90d':
      return addDays(today, -89);
    case '1y':
      return addDays(today, -364);
    case 'all':
      return null;
  }
}

export type PeriodComparison = {
  average: number | null;
  previousAverage: number | null;
  /** Current minus previous average. Null unless both periods have entries. */
  delta: number | null;
};

function averageBetween(
  entries: readonly WeightPoint[],
  start: LocalDate,
  end: LocalDate,
): number | null {
  const inside = entries.filter((e) => e.localDate >= start && e.localDate <= end);
  if (inside.length === 0) return null;
  return inside.reduce((total, e) => total + e.weightKg, 0) / inside.length;
}

function compare(
  entries: readonly WeightPoint[],
  start: LocalDate,
  end: LocalDate,
  previousStart: LocalDate,
  previousEnd: LocalDate,
): PeriodComparison {
  const average = averageBetween(entries, start, end);
  const previousAverage = averageBetween(entries, previousStart, previousEnd);
  return {
    average,
    previousAverage,
    delta: average !== null && previousAverage !== null ? average - previousAverage : null,
  };
}

/** This week so far against the same days of last week, so a new week is a fair comparison. */
export function compareWeek(
  entries: readonly WeightPoint[],
  today: LocalDate,
  weekStart: WeekStart,
): PeriodComparison {
  const start = toLocalDate(
    startOfWeek(parseLocalDate(today), { weekStartsOn: weekStart === 'monday' ? 1 : 0 }),
  );
  return compare(entries, start, today, addDays(start, -7), addDays(today, -7));
}

/** This month so far against the same span of last month, capped at last month's final day. */
export function compareMonth(entries: readonly WeightPoint[], today: LocalDate): PeriodComparison {
  const date = parseLocalDate(today);
  const lastMonth = subMonths(startOfMonth(date), 1);
  const lastMonthEnd = endOfMonth(lastMonth);
  const previousEnd = new Date(
    lastMonth.getFullYear(),
    lastMonth.getMonth(),
    Math.min(getDate(date), getDate(lastMonthEnd)),
  );
  return compare(
    entries,
    toLocalDate(startOfMonth(date)),
    today,
    toLocalDate(lastMonth),
    toLocalDate(previousEnd),
  );
}
