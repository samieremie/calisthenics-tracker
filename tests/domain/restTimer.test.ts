import {
  adjustRest,
  clampDefaultRest,
  isRestOver,
  remainingSeconds,
  restFraction,
  startRest,
} from '@/domain/restTimer';

describe('rest timer', () => {
  const timer = startRest(1000, 90);

  it('ends the given time after it starts', () => {
    expect(timer).toEqual({ endsAt: 91000, totalS: 90 });
  });

  it('rounds time left up, never below zero', () => {
    expect(remainingSeconds(timer, 1000)).toBe(90);
    expect(remainingSeconds(timer, 1500)).toBe(90);
    expect(remainingSeconds(timer, 90999)).toBe(1);
    expect(remainingSeconds(timer, 91000)).toBe(0);
    expect(remainingSeconds(timer, 999999)).toBe(0);
  });

  it('stays correct however long the phone was locked', () => {
    expect(remainingSeconds(timer, 1000 + 60_000)).toBe(30);
    expect(isRestOver(timer, 1000 + 89_999)).toBe(false);
    expect(isRestOver(timer, 1000 + 90_000)).toBe(true);
  });

  it('adds and removes time from what is left', () => {
    const now = 31000; // 60s left
    expect(remainingSeconds(adjustRest(timer, now, 15)!, now)).toBe(75);
    expect(remainingSeconds(adjustRest(timer, now, -15)!, now)).toBe(45);
  });

  it('returns null when time runs out from an adjustment', () => {
    const now = 81000; // 10s left
    expect(adjustRest(timer, now, -15)).toBeNull();
    expect(adjustRest(timer, 76000, -15)).toBeNull(); // exactly 15s left
  });

  it('grows the total when time is added past it, so progress stays valid', () => {
    const result = adjustRest(timer, 1000, 15)!;
    expect(result.totalS).toBe(105);
    expect(restFraction(result, 1000)).toBe(1);
  });

  it('caps an adjusted rest at an hour', () => {
    const long = startRest(0, 3590);
    expect(remainingSeconds(adjustRest(long, 0, 15)!, 0)).toBe(3600);
  });

  it('reports progress from full to empty', () => {
    expect(restFraction(timer, 1000)).toBe(1);
    expect(restFraction(timer, 46000)).toBe(0.5);
    expect(restFraction(timer, 91000)).toBe(0);
    expect(restFraction(timer, 999999)).toBe(0);
  });

  it('keeps the default rest within limits', () => {
    expect(clampDefaultRest(0)).toBe(15);
    expect(clampDefaultRest(90)).toBe(90);
    expect(clampDefaultRest(601)).toBe(600);
  });
});
