import { addDays as addDaysFn, differenceInCalendarDays, format } from 'date-fns';

/** A calendar date as "YYYY-MM-DD", fixed when recorded so time zones never move it. */
export type LocalDate = string;

export function toLocalDate(date: Date): LocalDate {
  return format(date, 'yyyy-MM-dd');
}

export function parseLocalDate(localDate: LocalDate): Date {
  const [year, month, day] = localDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(localDate: LocalDate, days: number): LocalDate {
  return toLocalDate(addDaysFn(parseLocalDate(localDate), days));
}

/** Calendar days from `earlier` to `later`. Unaffected by daylight saving. */
export function daysBetween(earlier: LocalDate, later: LocalDate): number {
  return differenceInCalendarDays(parseLocalDate(later), parseLocalDate(earlier));
}

export function formatDate(localDate: LocalDate, pattern = 'EEE d MMM yyyy'): string {
  return format(parseLocalDate(localDate), pattern);
}
