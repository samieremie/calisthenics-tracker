import {
  defaultSetValues,
  elapsedSeconds,
  formatDuration,
  formatLastTime,
  formatSet,
  labelSets,
  resolveSetInput,
  setValuesFromLogged,
  stepAmount,
  summarizeSets,
  type LoggedSet,
} from '@/domain/workout';

const set = (overrides: Partial<LoggedSet> = {}): LoggedSet => ({
  reps: 10,
  durationS: null,
  loadKg: null,
  assistLabel: null,
  isWarmup: false,
  ...overrides,
});
const hold = (durationS: number) => set({ reps: null, durationS });
const values = (amount: string, load = '', assist = '', isWarmup = false) => ({
  amount,
  load,
  assist,
  isWarmup,
});

describe('formatting', () => {
  it('formats durations', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(45)).toBe('0:45');
    expect(formatDuration(125)).toBe('2:05');
    expect(formatDuration(3750)).toBe('1:02:30');
  });

  it('never reports negative elapsed time, even if the clock moved back', () => {
    expect(elapsedSeconds('2026-01-01T10:00:00Z', '2026-01-01T10:01:30Z')).toBe(90);
    expect(elapsedSeconds('2026-01-01T10:00:00Z', '2026-01-01T09:00:00Z')).toBe(0);
  });

  it('describes a set fully', () => {
    expect(formatSet(set({ reps: 11 }), 'kg')).toBe('11 reps');
    expect(formatSet(hold(45), 'kg')).toBe('0:45');
    expect(formatSet(set({ reps: 8, loadKg: 5 }), 'kg')).toBe('8 reps, +5.0 kg');
    expect(formatSet(set({ reps: 8, loadKg: 5 }), 'lb')).toBe('8 reps, +11.0 lb');
    expect(formatSet(set({ reps: 5, assistLabel: 'red band' }), 'kg')).toBe('5 reps, red band');
  });

  it('summarizes last time without warm-ups', () => {
    expect(
      formatLastTime([set({ reps: 5, isWarmup: true }), set({ reps: 11 }), set({ reps: 9 })], 'kg'),
    ).toBe('11, 9');
    expect(formatLastTime([hold(45), hold(40)], 'kg')).toBe('0:45, 0:40');
    expect(formatLastTime([set({ reps: 8, loadKg: 5 })], 'kg')).toBe('8 +5');
  });
});

describe('defaultSetValues', () => {
  it('starts blank with no history', () => {
    expect(defaultSetValues([], [], 'kg')).toEqual(values(''));
  });

  it('follows the matching set from last time', () => {
    const last = [set({ reps: 12 }), set({ reps: 10 }), set({ reps: 8 })];
    expect(defaultSetValues([], last, 'kg').amount).toBe('12');
  });

  it('prefers the previous set this session', () => {
    const last = [set({ reps: 12 }), set({ reps: 10 })];
    expect(defaultSetValues([set({ reps: 7 })], last, 'kg').amount).toBe('7');
  });

  it('uses the last known set when going past last time', () => {
    expect(defaultSetValues([], [set({ reps: 9 })], 'kg').amount).toBe('9');
  });

  it('ignores warm-ups as a suggestion, and never starts as a warm-up', () => {
    const result = defaultSetValues([set({ reps: 3, isWarmup: true })], [set({ reps: 9 })], 'kg');
    expect(result.amount).toBe('9');
    expect(result.isWarmup).toBe(false);
  });

  it('carries load in the display unit, and assistance', () => {
    const last = [set({ loadKg: 5, assistLabel: 'red band' })];
    expect(defaultSetValues([], last, 'lb')).toEqual(values('10', '11.0', 'red band'));
  });

  it('fills in holds as seconds', () => {
    expect(defaultSetValues([], [hold(45)], 'kg').amount).toBe('45');
  });
});

describe('resolveSetInput', () => {
  it('stores reps and holds in their own fields', () => {
    expect(resolveSetInput(values('11'), 'reps', 'kg')).toEqual({
      ok: true,
      set: set({ reps: 11 }),
    });
    expect(resolveSetInput(values('45'), 'hold', 'kg')).toEqual({ ok: true, set: hold(45) });
  });

  it.each(['', '0', '-3', '2.5', 'abc'])('rejects an amount of %p', (amount) => {
    expect(resolveSetInput(values(amount), 'reps', 'kg').ok).toBe(false);
  });

  it('rejects impossible amounts', () => {
    expect(resolveSetInput(values('1001'), 'reps', 'kg').ok).toBe(false);
    expect(resolveSetInput(values('3601'), 'hold', 'kg').ok).toBe(false);
  });

  it('converts load to kg, accepting a comma', () => {
    const result = resolveSetInput(values('8', '2,5'), 'reps', 'kg');
    expect(result).toEqual({ ok: true, set: set({ reps: 8, loadKg: 2.5 }) });
    const pounds = resolveSetInput(values('8', '10'), 'reps', 'lb');
    expect(pounds.ok && pounds.set.loadKg).toBeCloseTo(4.5359237, 6);
  });

  it('treats blank and zero load as bodyweight', () => {
    for (const load of ['', '0', ' ']) {
      const result = resolveSetInput(values('8', load), 'reps', 'kg');
      expect(result.ok && result.set.loadKg).toBeNull();
    }
  });

  it('rejects unreadable and excessive load', () => {
    expect(resolveSetInput(values('8', 'lots'), 'reps', 'kg').ok).toBe(false);
    expect(resolveSetInput(values('8', '501'), 'reps', 'kg').ok).toBe(false);
  });

  it('keeps an exact stored load when editing a set without changing it', () => {
    const stored = 10 * 0.45359237;
    const form = setValuesFromLogged(set({ reps: 8, loadKg: stored }), 'kg');
    expect(form.load).toBe('4.5');
    const result = resolveSetInput(form, 'reps', 'kg', stored);
    expect(result.ok && result.set.loadKg).toBe(stored);
  });

  it('trims assistance and keeps the warm-up flag', () => {
    const result = resolveSetInput(values('5', '', '  red band ', true), 'reps', 'kg');
    expect(result).toEqual({
      ok: true,
      set: set({ reps: 5, assistLabel: 'red band', isWarmup: true }),
    });
  });
});

describe('labelSets', () => {
  it('numbers working sets, skipping warm-ups', () => {
    expect(labelSets([set({ isWarmup: true }), set(), set({ isWarmup: true }), set()])).toEqual([
      'W',
      '1',
      'W',
      '2',
    ]);
  });
});

describe('stepAmount', () => {
  it('steps, treats blank as zero, and never goes negative', () => {
    expect(stepAmount('10', 1)).toBe('11');
    expect(stepAmount('', 5)).toBe('5');
    expect(stepAmount('abc', 1)).toBe('1');
    expect(stepAmount('2', -5)).toBe('0');
  });
});

describe('summarizeSets', () => {
  it('totals working sets only, and counts load volume only for weighted reps', () => {
    expect(
      summarizeSets([
        set({ reps: 5, isWarmup: true }),
        set({ reps: 10 }),
        set({ reps: 8, loadKg: 5 }),
        hold(30),
        { ...hold(20), loadKg: 10 },
      ]),
    ).toEqual({ workingSets: 4, totalReps: 18, totalHoldS: 50, loadVolumeKg: 40 });
  });

  it('is all zero for nothing', () => {
    expect(summarizeSets([])).toEqual({
      workingSets: 0,
      totalReps: 0,
      totalHoldS: 0,
      loadVolumeKg: 0,
    });
  });
});
