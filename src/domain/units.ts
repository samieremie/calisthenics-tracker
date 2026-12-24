export type WeightUnit = 'kg' | 'lb';

export const KG_PER_LB = 0.45359237;

/** Accepted range, in kg. Wide enough for any real entry while still catching typos like 725. */
export const MIN_WEIGHT_KG = 20;
export const MAX_WEIGHT_KG = 500;

export function kgToUnit(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? kg : kg / KG_PER_LB;
}

export function unitToKg(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? value : value * KG_PER_LB;
}

/** The number as shown in an input, e.g. "72.4". */
export function formatWeightValue(kg: number, unit: WeightUnit): string {
  return kgToUnit(kg, unit).toFixed(1);
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  return `${formatWeightValue(kg, unit)} ${unit}`;
}

/** A signed change, e.g. "+0.4 kg". Values that round to zero show no sign. */
export function formatWeightDelta(kgDelta: number, unit: WeightUnit): string {
  const rounded = Number(kgToUnit(kgDelta, unit).toFixed(1));
  if (rounded === 0) return `0.0 ${unit}`;
  const sign = rounded > 0 ? '+' : '−';
  return `${sign}${Math.abs(rounded).toFixed(1)} ${unit}`;
}

/** Reads typed text. Accepts a comma or a dot as the decimal mark, since iPhone keypads vary by region. */
export function parseWeightInput(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,4}([.,]\d{1,2})?$/.test(trimmed)) return null;
  return Number(trimmed.replace(',', '.'));
}

export type WeightSaveResult = { ok: true; weightKg: number } | { ok: false; message: string };

/**
 * Turns typed text into the kg value to store. If the text still shows the value already saved, the
 * stored number is kept exactly, so re-saving never drifts it through display rounding.
 */
export function resolveWeightInput(
  text: string,
  unit: WeightUnit,
  existingKg?: number,
): WeightSaveResult {
  const value = parseWeightInput(text);
  if (value === null) return { ok: false, message: 'Enter a weight, like 72.5' };

  if (existingKg !== undefined && value === Number(formatWeightValue(existingKg, unit))) {
    return { ok: true, weightKg: existingKg };
  }

  const weightKg = unitToKg(value, unit);
  if (weightKg < MIN_WEIGHT_KG || weightKg > MAX_WEIGHT_KG) {
    const low = Math.ceil(kgToUnit(MIN_WEIGHT_KG, unit));
    const high = Math.floor(kgToUnit(MAX_WEIGHT_KG, unit));
    return { ok: false, message: `Enter a weight between ${low} and ${high} ${unit}` };
  }
  return { ok: true, weightKg };
}
