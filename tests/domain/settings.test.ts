import { parseSettings } from '@/domain/settings';

describe('parseSettings', () => {
  it('falls back to defaults when nothing is stored', () => {
    expect(parseSettings([])).toEqual({
      weightUnit: 'kg',
      goalWeightKg: null,
      weekStart: 'monday',
      defaultRestSeconds: 90,
      timerSound: true,
      keepAwake: true,
      restAlertsAsked: false,
    });
  });

  it('reads stored values', () => {
    expect(
      parseSettings([
        { key: 'weight_unit', value: 'lb' },
        { key: 'goal_weight_kg', value: '70.5' },
        { key: 'week_start', value: 'sunday' },
      ]),
    ).toMatchObject({ weightUnit: 'lb', goalWeightKg: 70.5, weekStart: 'sunday' });
  });

  it('ignores unreadable values', () => {
    expect(
      parseSettings([
        { key: 'weight_unit', value: 'stone' },
        { key: 'goal_weight_kg', value: 'abc' },
        { key: 'week_start', value: 'friday' },
      ]),
    ).toMatchObject({ weightUnit: 'kg', goalWeightKg: null, weekStart: 'monday' });
  });

  it('reads rest timer settings, keeping rest within limits', () => {
    const read = (value: string) =>
      parseSettings([{ key: 'default_rest_seconds', value }]).defaultRestSeconds;
    expect(read('120')).toBe(120);
    expect(read('5')).toBe(15);
    expect(read('9999')).toBe(600);
    expect(read('abc')).toBe(90);
    expect(read('0')).toBe(90);
    expect(
      parseSettings([
        { key: 'timer_sound', value: 'false' },
        { key: 'keep_awake', value: 'false' },
        { key: 'rest_alerts_asked', value: 'true' },
      ]),
    ).toMatchObject({ timerSound: false, keepAwake: false, restAlertsAsked: true });
  });
});
