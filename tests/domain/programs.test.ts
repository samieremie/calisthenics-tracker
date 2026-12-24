import {
  DEFAULT_TARGETS,
  formatRest,
  formatTargets,
  parseWeekdays,
  resolveTargets,
  resolveTargetValues,
  targetsToValues,
  trainingDayInfo,
} from '@/domain/programs';
import { defaultSetValues } from '@/domain/workout';

const base = DEFAULT_TARGETS.reps;
const values = (overrides = {}) => ({
  sets: '3',
  min: '8',
  max: '12',
  load: '',
  rest: '',
  notes: '',
  ...overrides,
});

describe('resolveTargets', () => {
  it('leaves normal weeks alone', () => {
    expect(resolveTargets(base, false)).toBe(base);
  });

  it('halves sets in a deload, rounding up, and keeps the rest', () => {
    expect(resolveTargets({ ...base, targetSets: 4 }, true).targetSets).toBe(2);
    expect(resolveTargets({ ...base, targetSets: 3 }, true).targetSets).toBe(2);
    expect(resolveTargets({ ...base, targetSets: 1 }, true).targetSets).toBe(1);
    const result = resolveTargets({ ...base, targetLoadKg: 5, restSeconds: 60 }, true);
    expect(result).toMatchObject({ targetMin: 8, targetMax: 12, targetLoadKg: 5, restSeconds: 60 });
  });
});

describe('formatting', () => {
  it('describes targets', () => {
    expect(formatTargets(base, 'reps', 'kg')).toBe('3 x 8-12 reps');
    expect(formatTargets(DEFAULT_TARGETS.hold, 'hold', 'kg')).toBe('3 x 20-30 s');
    expect(formatTargets({ ...base, targetMin: 5, targetMax: 5 }, 'reps', 'kg')).toBe('3 x 5 reps');
    expect(formatTargets({ ...base, targetLoadKg: 5 }, 'reps', 'lb')).toBe(
      '3 x 8-12 reps, +11.0 lb',
    );
  });

  it('describes rest', () => {
    expect(formatRest(null)).toBe('default rest');
    expect(formatRest(90)).toBe('1:30 rest');
  });
});

describe('resolveTargetValues', () => {
  it('reads valid input', () => {
    expect(resolveTargetValues(values({ rest: '90', notes: ' slow ' }), 'reps', 'kg')).toEqual({
      ok: true,
      targets: { ...base, restSeconds: 90, notes: 'slow' },
    });
  });

  it('treats a blank rest as the default', () => {
    const result = resolveTargetValues(values(), 'reps', 'kg');
    expect(result.ok && result.targets.restSeconds).toBeNull();
  });

  it('allows zero rest, which is different from the default', () => {
    const result = resolveTargetValues(values({ rest: '0' }), 'reps', 'kg');
    expect(result.ok && result.targets.restSeconds).toBe(0);
  });

  it.each([
    [{ sets: '0' }],
    [{ sets: '21' }],
    [{ sets: '' }],
    [{ min: '0' }],
    [{ max: 'abc' }],
    [{ min: '12', max: '8' }],
    [{ min: '1001', max: '1001' }],
    [{ load: 'lots' }],
    [{ load: '501' }],
    [{ rest: '1801' }],
    [{ rest: 'abc' }],
  ])('rejects %j', (change) => {
    expect(resolveTargetValues(values(change), 'reps', 'kg').ok).toBe(false);
  });

  it('allows longer holds than reps', () => {
    expect(resolveTargetValues(values({ min: '2000', max: '2000' }), 'hold', 'kg').ok).toBe(true);
  });

  it('converts load to kg, and keeps an exact value when unchanged', () => {
    const pounds = resolveTargetValues(values({ load: '10' }), 'reps', 'lb');
    expect(pounds.ok && pounds.targets.targetLoadKg).toBeCloseTo(4.5359237, 6);
    const stored = 4.5359237;
    const form = targetsToValues({ ...base, targetLoadKg: stored }, 'kg');
    const same = resolveTargetValues(form, 'reps', 'kg', stored);
    expect(same.ok && same.targets.targetLoadKg).toBe(stored);
  });

  it('round-trips through the form', () => {
    const targets = { ...base, restSeconds: 45, notes: 'slow' };
    const result = resolveTargetValues(targetsToValues(targets, 'kg'), 'reps', 'kg');
    expect(result).toEqual({ ok: true, targets });
  });
});

describe('parseWeekdays', () => {
  it('reads valid lists and ignores bad data', () => {
    expect(parseWeekdays('[1,3,5]')).toEqual([1, 3, 5]);
    expect(parseWeekdays('[1,9,"x"]')).toEqual([1]);
    expect(parseWeekdays('nope')).toEqual([]);
    expect(parseWeekdays('{}')).toEqual([]);
  });
});

describe('trainingDayInfo', () => {
  // 2026-12-24 is a Thursday (4).
  it('recognizes training days and finds the next one', () => {
    expect(trainingDayInfo('2026-12-24', [1, 4])).toEqual({
      isTrainingDay: true,
      nextTrainingDate: '2026-12-28',
    });
    expect(trainingDayInfo('2026-12-25', [1, 4])).toEqual({
      isTrainingDay: false,
      nextTrainingDate: '2026-12-28',
    });
  });

  it('handles a single weekday, a week ahead', () => {
    expect(trainingDayInfo('2026-12-24', [4]).nextTrainingDate).toBe('2026-12-31');
  });

  it('treats no weekdays as unscheduled', () => {
    expect(trainingDayInfo('2026-12-24', [])).toEqual({
      isTrainingDay: true,
      nextTrainingDate: null,
    });
  });
});

describe('defaultSetValues with a target', () => {
  const target = { min: 8, loadKg: 5 };

  it('starts from the target with no history', () => {
    expect(defaultSetValues([], [], 'kg', target)).toMatchObject({ amount: '8', load: '5.0' });
  });

  it('prefers real history over the target', () => {
    const last = [{ reps: 11, durationS: null, loadKg: null, assistLabel: null, isWarmup: false }];
    expect(defaultSetValues([], last, 'kg', target).amount).toBe('11');
  });

  it('stays blank without either', () => {
    expect(defaultSetValues([], [], 'kg', null).amount).toBe('');
  });
});
