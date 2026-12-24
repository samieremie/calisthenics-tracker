import {
  formatWeightValue,
  kgToUnit,
  MAX_WEIGHT_KG,
  parseWeightInput,
  unitToKg,
  type WeightUnit,
} from './units';

export type TrackingType = 'reps' | 'hold';

export type LoggedSet = {
  reps: number | null;
  durationS: number | null;
  loadKg: number | null;
  assistLabel: string | null;
  isWarmup: boolean;
};

export type SetValues = {
  amount: string;
  load: string;
  assist: string;
  isWarmup: boolean;
};

const MAX_REPS = 1000;
const MAX_DURATION_S = 3600;

/** "0:45", or "1:02:30" past an hour. */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

/** Seconds between two ISO timestamps, never negative, e.g. if the phone's clock changes. */
export function elapsedSeconds(startedAt: string, endedAt: string | Date): number {
  const end = typeof endedAt === 'string' ? new Date(endedAt) : endedAt;
  return Math.max(0, Math.floor((end.getTime() - new Date(startedAt).getTime()) / 1000));
}

/** One set for a list, e.g. "11 reps, +5.0 kg, red band". */
export function formatSet(set: LoggedSet, unit: WeightUnit): string {
  const parts = [set.durationS !== null ? formatDuration(set.durationS) : `${set.reps ?? 0} reps`];
  if (set.loadKg !== null && set.loadKg > 0)
    parts.push(`+${formatWeightValue(set.loadKg, unit)} ${unit}`);
  if (set.assistLabel) parts.push(set.assistLabel);
  return parts.join(', ');
}

/** A session's sets in short form, e.g. "11, 10, 9" or "0:45, 0:40". Warm-ups are left out. */
export function formatLastTime(sets: readonly LoggedSet[], unit: WeightUnit): string {
  return sets
    .filter((set) => !set.isWarmup)
    .map((set) => {
      const amount = set.durationS !== null ? formatDuration(set.durationS) : String(set.reps ?? 0);
      const load =
        set.loadKg !== null && set.loadKg > 0
          ? ` +${Number(kgToUnit(set.loadKg, unit).toFixed(1))}`
          : '';
      return `${amount}${load}`;
    })
    .join(', ');
}

function valuesFrom(set: LoggedSet, unit: WeightUnit, isWarmup: boolean): SetValues {
  return {
    amount: String(set.durationS ?? set.reps ?? ''),
    load: set.loadKg !== null ? formatWeightValue(set.loadKg, unit) : '',
    assist: set.assistLabel ?? '',
    isWarmup,
  };
}

/**
 * What the next set starts with: the previous set this session, otherwise the matching set from last
 * time, otherwise the last set from then, otherwise the program's target, otherwise blank. Warm-ups
 * don't suggest working sets.
 */
export function defaultSetValues(
  thisSession: readonly LoggedSet[],
  lastTime: readonly LoggedSet[],
  unit: WeightUnit,
  target?: { min: number | null; loadKg: number | null } | null,
): SetValues {
  const working = lastTime.filter((set) => !set.isWarmup);
  const currentWorking = thisSession.filter((set) => !set.isWarmup);
  const source =
    currentWorking[currentWorking.length - 1] ??
    working[currentWorking.length] ??
    working[working.length - 1];
  if (source) return valuesFrom(source, unit, false);
  return {
    amount: target?.min ? String(target.min) : '',
    load: target?.loadKg ? formatWeightValue(target.loadKg, unit) : '',
    assist: '',
    isWarmup: false,
  };
}

export function setValuesFromLogged(set: LoggedSet, unit: WeightUnit): SetValues {
  return valuesFrom(set, unit, set.isWarmup);
}

export type ResolvedSet =
  | {
      ok: true;
      set: LoggedSet;
    }
  | { ok: false; message: string };

/** Turns what was typed into a set to store. Load is kept in kg, and a load of 0 means none. */
export function resolveSetInput(
  values: SetValues,
  tracking: TrackingType,
  unit: WeightUnit,
  existingLoadKg?: number | null,
): ResolvedSet {
  const amountText = values.amount.trim();
  if (!/^\d+$/.test(amountText) || Number(amountText) < 1) {
    return {
      ok: false,
      message: tracking === 'reps' ? 'Enter the number of reps' : 'Enter the seconds held',
    };
  }
  const amount = Number(amountText);
  if (tracking === 'reps' && amount > MAX_REPS) {
    return { ok: false, message: `Enter at most ${MAX_REPS} reps` };
  }
  if (tracking === 'hold' && amount > MAX_DURATION_S) {
    return { ok: false, message: `Enter at most ${MAX_DURATION_S} seconds` };
  }

  let loadKg: number | null = null;
  const loadText = values.load.trim();
  if (loadText !== '') {
    const parsed = parseWeightInput(loadText);
    if (parsed === null) return { ok: false, message: 'Enter added weight as a number, like 5' };
    const unchanged =
      existingLoadKg !== undefined &&
      existingLoadKg !== null &&
      parsed === Number(formatWeightValue(existingLoadKg, unit));
    const converted = unchanged ? existingLoadKg : unitToKg(parsed, unit);
    if (converted > MAX_WEIGHT_KG) {
      const max = Math.floor(kgToUnit(MAX_WEIGHT_KG, unit));
      return { ok: false, message: `Enter at most ${max} ${unit} of added weight` };
    }
    loadKg = converted > 0 ? converted : null;
  }

  return {
    ok: true,
    set: {
      reps: tracking === 'reps' ? amount : null,
      durationS: tracking === 'hold' ? amount : null,
      loadKg,
      assistLabel: values.assist.trim() || null,
      isWarmup: values.isWarmup,
    },
  };
}

/** Display labels for a list of sets: "W" for warm-ups, and working sets numbered from 1. */
export function labelSets(sets: readonly Pick<LoggedSet, 'isWarmup'>[]): string[] {
  let working = 0;
  return sets.map((set) => {
    if (set.isWarmup) return 'W';
    working += 1;
    return String(working);
  });
}

/** Adds to a typed amount for the stepper buttons, staying at 0 or above. */
export function stepAmount(amount: string, step: number): string {
  const current = /^\d+$/.test(amount.trim()) ? Number(amount) : 0;
  return String(Math.max(0, current + step));
}

export type SessionTotals = {
  workingSets: number;
  totalReps: number;
  totalHoldS: number;
  /** Reps x added kg, for weighted reps only. Bodyweight isn't estimated. */
  loadVolumeKg: number;
};

/** Warm-ups don't count towards any total. */
export function summarizeSets(sets: readonly LoggedSet[]): SessionTotals {
  const totals: SessionTotals = { workingSets: 0, totalReps: 0, totalHoldS: 0, loadVolumeKg: 0 };
  for (const set of sets) {
    if (set.isWarmup) continue;
    totals.workingSets += 1;
    totals.totalReps += set.reps ?? 0;
    totals.totalHoldS += set.durationS ?? 0;
    if (set.loadKg !== null && set.reps !== null) totals.loadVolumeKg += set.loadKg * set.reps;
  }
  return totals;
}
