import { parseSettings } from '@/domain/settings';

describe('parseSettings', () => {
  it('falls back to defaults when nothing is stored', () => {
    expect(parseSettings([])).toEqual({
      weightUnit: 'kg',
      goalWeightKg: null,
      weekStart: 'monday',
    });
  });

  it('reads stored values', () => {
    expect(
      parseSettings([
        { key: 'weight_unit', value: 'lb' },
        { key: 'goal_weight_kg', value: '70.5' },
        { key: 'week_start', value: 'sunday' },
      ]),
    ).toEqual({ weightUnit: 'lb', goalWeightKg: 70.5, weekStart: 'sunday' });
  });

  it('ignores unreadable values', () => {
    expect(
      parseSettings([
        { key: 'weight_unit', value: 'stone' },
        { key: 'goal_weight_kg', value: 'abc' },
        { key: 'week_start', value: 'friday' },
      ]),
    ).toEqual({ weightUnit: 'kg', goalWeightKg: null, weekStart: 'monday' });
  });
});
