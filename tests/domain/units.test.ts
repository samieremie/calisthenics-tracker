import {
  formatWeight,
  formatWeightDelta,
  formatWeightValue,
  KG_PER_LB,
  parseWeightInput,
  resolveWeightInput,
  unitToKg,
} from '@/domain/units';

describe('conversion and display', () => {
  it('shows the same stored value in either unit', () => {
    expect(formatWeight(72.5, 'kg')).toBe('72.5 kg');
    expect(formatWeight(72.5, 'lb')).toBe('159.8 lb');
  });

  it('uses the exact definition of a pound', () => {
    expect(unitToKg(100, 'lb')).toBeCloseTo(45.359237, 6);
    expect(KG_PER_LB).toBe(0.45359237);
  });

  it('signs changes, and shows none when they round to zero', () => {
    expect(formatWeightDelta(0.44, 'kg')).toBe('+0.4 kg');
    expect(formatWeightDelta(-1, 'lb')).toBe('−2.2 lb');
    expect(formatWeightDelta(0.01, 'kg')).toBe('0.0 kg');
    expect(formatWeightDelta(-0.01, 'kg')).toBe('0.0 kg');
  });
});

describe('parseWeightInput', () => {
  it.each([
    ['72.5', 72.5],
    ['72,5', 72.5],
    [' 72 ', 72],
    ['72.25', 72.25],
  ])('reads %p', (text, expected) => {
    expect(parseWeightInput(text)).toBe(expected);
  });

  it.each(['', 'abc', '-70', '7.2.5', '1,234.5', '72.', '72.555'])('rejects %p', (text) => {
    expect(parseWeightInput(text)).toBeNull();
  });
});

describe('resolveWeightInput', () => {
  it('stores what was typed, converted to kg', () => {
    expect(resolveWeightInput('160', 'lb')).toEqual({ ok: true, weightKg: 160 * KG_PER_LB });
    expect(resolveWeightInput('72,5', 'kg')).toEqual({ ok: true, weightKg: 72.5 });
  });

  it('keeps the stored value exactly when the shown value is unchanged', () => {
    const stored = 72.5747792;
    const shown = formatWeightValue(stored, 'kg');
    expect(shown).toBe('72.6');
    expect(resolveWeightInput(shown, 'kg', stored)).toEqual({ ok: true, weightKg: stored });
    const shownLb = formatWeightValue(stored, 'lb');
    expect(resolveWeightInput(shownLb, 'lb', stored)).toEqual({ ok: true, weightKg: stored });
  });

  it('replaces the stored value when the number changes', () => {
    expect(resolveWeightInput('72.7', 'kg', 72.5747792)).toEqual({ ok: true, weightKg: 72.7 });
  });

  it('explains invalid and out-of-range input in the current unit', () => {
    expect(resolveWeightInput('abc', 'kg')).toEqual({
      ok: false,
      message: 'Enter a weight, like 72.5',
    });
    expect(resolveWeightInput('725', 'kg')).toEqual({
      ok: false,
      message: 'Enter a weight between 20 and 500 kg',
    });
    expect(resolveWeightInput('20', 'lb')).toEqual({
      ok: false,
      message: 'Enter a weight between 45 and 1102 lb',
    });
  });

  it('survives switching units back and forth without changing what is stored', () => {
    const stored = 160 * KG_PER_LB;
    for (const unit of ['kg', 'lb', 'kg', 'lb'] as const) {
      const result = resolveWeightInput(formatWeightValue(stored, unit), unit, stored);
      expect(result).toEqual({ ok: true, weightKg: stored });
    }
  });
});
