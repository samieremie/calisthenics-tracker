import { getDay } from 'date-fns';
import { addDays, parseLocalDate, type LocalDate } from './dates';
import {
  formatWeightValue,
  kgToUnit,
  MAX_WEIGHT_KG,
  parseWeightInput,
  unitToKg,
  type WeightUnit,
} from './units';
import { formatDuration, type TrackingType } from './workout';

export type Targets = {
  targetSets: number;
  targetMin: number;
  targetMax: number;
  targetLoadKg: number | null;
  restSeconds: number | null;
};

export type TargetValues = {
  sets: string;
  min: string;
  max: string;
  load: string;
  rest: string;
  notes: string;
};

const MAX_SETS = 20;
const MAX_REPS = 1000;
const MAX_HOLD_S = 3600;
const MAX_REST_S = 1800;

export const DEFAULT_TARGETS: Record<TrackingType, Targets> = {
  reps: { targetSets: 3, targetMin: 8, targetMax: 12, targetLoadKg: null, restSeconds: null },
  hold: { targetSets: 3, targetMin: 20, targetMax: 30, targetLoadKg: null, restSeconds: null },
};

/** A deload week halves the sets, rounding up, and keeps reps, time and load. */
export function resolveTargets(targets: Targets, isDeload: boolean): Targets {
  return isDeload ? { ...targets, targetSets: Math.ceil(targets.targetSets / 2) } : targets;
}

/** e.g. "3 x 8-12 reps, +5.0 kg", or "3 x 20-30 s". A single value isn't shown as a range. */
export function formatTargets(
  targets: Pick<Targets, 'targetSets' | 'targetMin' | 'targetMax' | 'targetLoadKg'>,
  tracking: TrackingType,
  unit: WeightUnit,
): string {
  const range =
    targets.targetMin === targets.targetMax
      ? String(targets.targetMin)
      : `${targets.targetMin}-${targets.targetMax}`;
  const amount = `${targets.targetSets} x ${range} ${tracking === 'reps' ? 'reps' : 's'}`;
  return targets.targetLoadKg
    ? `${amount}, +${formatWeightValue(targets.targetLoadKg, unit)} ${unit}`
    : amount;
}

export function formatRest(restSeconds: number | null): string {
  return restSeconds === null ? 'default rest' : `${formatDuration(restSeconds)} rest`;
}

export function targetsToValues(
  targets: Targets & { notes?: string | null },
  unit: WeightUnit,
): TargetValues {
  return {
    sets: String(targets.targetSets),
    min: String(targets.targetMin),
    max: String(targets.targetMax),
    load: targets.targetLoadKg !== null ? formatWeightValue(targets.targetLoadKg, unit) : '',
    rest: targets.restSeconds !== null ? String(targets.restSeconds) : '',
    notes: targets.notes ?? '',
  };
}

export type ResolvedTargets =
  { ok: true; targets: Targets & { notes: string | null } } | { ok: false; message: string };

function wholeNumber(text: string): number | null {
  const trimmed = text.trim();
  return /^\d+$/.test(trimmed) ? Number(trimmed) : null;
}

export function resolveTargetValues(
  values: TargetValues,
  tracking: TrackingType,
  unit: WeightUnit,
  existingLoadKg?: number | null,
): ResolvedTargets {
  const sets = wholeNumber(values.sets);
  if (sets === null || sets < 1 || sets > MAX_SETS) {
    return { ok: false, message: `Enter 1 to ${MAX_SETS} sets` };
  }

  const noun = tracking === 'reps' ? 'reps' : 'seconds';
  const limit = tracking === 'reps' ? MAX_REPS : MAX_HOLD_S;
  const min = wholeNumber(values.min);
  const max = wholeNumber(values.max);
  if (min === null || min < 1 || min > limit || max === null || max < 1 || max > limit) {
    return { ok: false, message: `Enter a target of 1 to ${limit} ${noun}` };
  }
  if (min > max) return { ok: false, message: 'The lowest target must not exceed the highest' };

  let targetLoadKg: number | null = null;
  if (values.load.trim() !== '') {
    const parsed = parseWeightInput(values.load);
    if (parsed === null) return { ok: false, message: 'Enter added weight as a number, like 5' };
    const unchanged =
      existingLoadKg !== undefined &&
      existingLoadKg !== null &&
      parsed === Number(formatWeightValue(existingLoadKg, unit));
    const converted = unchanged ? existingLoadKg : unitToKg(parsed, unit);
    if (converted > MAX_WEIGHT_KG) {
      const most = Math.floor(kgToUnit(MAX_WEIGHT_KG, unit));
      return { ok: false, message: `Enter at most ${most} ${unit} of added weight` };
    }
    targetLoadKg = converted > 0 ? converted : null;
  }

  let restSeconds: number | null = null;
  if (values.rest.trim() !== '') {
    restSeconds = wholeNumber(values.rest);
    if (restSeconds === null || restSeconds > MAX_REST_S) {
      return { ok: false, message: `Enter rest as 0 to ${MAX_REST_S} seconds, or leave it blank` };
    }
  }

  return {
    ok: true,
    targets: {
      targetSets: sets,
      targetMin: min,
      targetMax: max,
      targetLoadKg,
      restSeconds,
      notes: values.notes.trim() || null,
    },
  };
}

export function weekdayOf(localDate: LocalDate): number {
  return getDay(parseLocalDate(localDate));
}

export function parseWeekdays(json: string): number[] {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6);
  } catch {
    return [];
  }
}

/** Weekdays only label days as training or rest. They never block a workout or create a backlog. */
export function trainingDayInfo(
  today: LocalDate,
  weekdays: readonly number[],
): { isTrainingDay: boolean; nextTrainingDate: LocalDate | null } {
  if (weekdays.length === 0) return { isTrainingDay: true, nextTrainingDate: null };
  for (let offset = 1; offset <= 7; offset += 1) {
    const date = addDays(today, offset);
    if (weekdays.includes(weekdayOf(date))) {
      return { isTrainingDay: weekdays.includes(weekdayOf(today)), nextTrainingDate: date };
    }
  }
  return { isTrainingDay: false, nextTrainingDate: null };
}
