import type { WeightUnit } from './units';
import type { WeekStart } from './weightTrend';

export const SETTING_KEYS = {
  weightUnit: 'weight_unit',
  goalWeightKg: 'goal_weight_kg',
  weekStart: 'week_start',
} as const;

export type AppSettings = {
  weightUnit: WeightUnit;
  goalWeightKg: number | null;
  weekStart: WeekStart;
};

/** Reads stored text into typed settings. Missing or unreadable values fall back to defaults. */
export function parseSettings(rows: readonly { key: string; value: string }[]): AppSettings {
  const values = new Map(rows.map((row) => [row.key, row.value]));
  const goal = Number(values.get(SETTING_KEYS.goalWeightKg));
  return {
    weightUnit: values.get(SETTING_KEYS.weightUnit) === 'lb' ? 'lb' : 'kg',
    goalWeightKg: Number.isFinite(goal) && goal > 0 ? goal : null,
    weekStart: values.get(SETTING_KEYS.weekStart) === 'sunday' ? 'sunday' : 'monday',
  };
}
