import { clampDefaultRest, DEFAULT_REST_S } from './restTimer';
import type { WeightUnit } from './units';
import type { WeekStart } from './weightTrend';

export const SETTING_KEYS = {
  weightUnit: 'weight_unit',
  goalWeightKg: 'goal_weight_kg',
  weekStart: 'week_start',
  defaultRestSeconds: 'default_rest_seconds',
  timerSound: 'timer_sound',
  keepAwake: 'keep_awake',
  restAlertsAsked: 'rest_alerts_asked',
  restEndsAt: 'rest_ends_at',
  restTotalSeconds: 'rest_total_seconds',
} as const;

export type AppSettings = {
  weightUnit: WeightUnit;
  goalWeightKg: number | null;
  weekStart: WeekStart;
  defaultRestSeconds: number;
  timerSound: boolean;
  keepAwake: boolean;
  restAlertsAsked: boolean;
};

/** Reads stored text into typed settings. Missing or unreadable values fall back to defaults. */
export function parseSettings(rows: readonly { key: string; value: string }[]): AppSettings {
  const values = new Map(rows.map((row) => [row.key, row.value]));
  const goal = Number(values.get(SETTING_KEYS.goalWeightKg));
  const rest = Number(values.get(SETTING_KEYS.defaultRestSeconds));
  return {
    weightUnit: values.get(SETTING_KEYS.weightUnit) === 'lb' ? 'lb' : 'kg',
    goalWeightKg: Number.isFinite(goal) && goal > 0 ? goal : null,
    weekStart: values.get(SETTING_KEYS.weekStart) === 'sunday' ? 'sunday' : 'monday',
    defaultRestSeconds:
      Number.isInteger(rest) && rest > 0 ? clampDefaultRest(rest) : DEFAULT_REST_S,
    timerSound: values.get(SETTING_KEYS.timerSound) !== 'false',
    keepAwake: values.get(SETTING_KEYS.keepAwake) !== 'false',
    restAlertsAsked: values.get(SETTING_KEYS.restAlertsAsked) === 'true',
  };
}
