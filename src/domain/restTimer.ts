/** The end is stored as a moment in time, so a locked phone or a closed app can't make it drift. */
export type RestTimer = { endsAt: number; totalS: number };

export const MIN_DEFAULT_REST_S = 15;
export const MAX_DEFAULT_REST_S = 600;
export const DEFAULT_REST_S = 90;
export const REST_ADJUST_S = 15;
const MAX_REST_S = 3600;

export function startRest(now: number, seconds: number): RestTimer {
  return { endsAt: now + seconds * 1000, totalS: seconds };
}

/** Whole seconds left, rounded up so it shows 0:00 only once the rest has really ended. */
export function remainingSeconds(timer: RestTimer, now: number): number {
  return Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
}

export function isRestOver(timer: RestTimer, now: number): boolean {
  return now >= timer.endsAt;
}

/** Changes this rest only. Returns null when the change uses up all the time left. */
export function adjustRest(timer: RestTimer, now: number, deltaS: number): RestTimer | null {
  const remaining = Math.min((timer.endsAt - now) / 1000 + deltaS, MAX_REST_S);
  if (remaining <= 0) return null;
  return {
    endsAt: now + remaining * 1000,
    // Keeps the progress bar sensible when time is added beyond the original length.
    totalS: Math.max(timer.totalS, Math.ceil(remaining)),
  };
}

/** Share of the rest still to go, from 1 down to 0. */
export function restFraction(timer: RestTimer, now: number): number {
  return Math.min(1, Math.max(0, (timer.endsAt - now) / (timer.totalS * 1000)));
}

export function clampDefaultRest(seconds: number): number {
  return Math.min(MAX_DEFAULT_REST_S, Math.max(MIN_DEFAULT_REST_S, seconds));
}
