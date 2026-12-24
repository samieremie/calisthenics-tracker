import {
  buildLineChart,
  MARGIN,
  nearestPointIndex,
  type ChartPoint,
} from '@/charts/lineChartModel';

const point = (localDate: string, value: number, trend = value): ChartPoint => ({
  localDate,
  value,
  trend,
});

const base = {
  xStart: '2026-03-01',
  xEnd: '2026-03-31',
  goal: null,
  minSpan: 2,
  width: 344,
  height: 220,
};

describe('buildLineChart', () => {
  const points = [point('2026-03-01', 70), point('2026-03-31', 72)];

  it('maps the date range onto the plot width', () => {
    const model = buildLineChart({ ...base, points, segments: [points] });
    expect(model.x('2026-03-01')).toBe(MARGIN.left);
    expect(model.x('2026-03-31')).toBe(344 - MARGIN.right);
  });

  it('does not start the y-axis at zero', () => {
    const model = buildLineChart({ ...base, points, segments: [points] });
    expect(model.yTicks[0]).toBeGreaterThan(60);
  });

  it('draws higher values nearer the top', () => {
    const model = buildLineChart({ ...base, points, segments: [points] });
    expect(model.y(72)).toBeLessThan(model.y(70));
  });

  it('draws one line per segment, with a break at gaps', () => {
    const a = [point('2026-03-01', 70), point('2026-03-02', 70)];
    const b = [point('2026-03-20', 71), point('2026-03-21', 71)];
    const model = buildLineChart({ ...base, points: [...a, ...b], segments: [a, b] });
    expect(model.paths).toHaveLength(2);
  });

  it('draws no line for a lone point, but still has a usable scale', () => {
    const lone = [point('2026-03-15', 70)];
    const model = buildLineChart({ ...base, points: lone, segments: [lone] });
    expect(model.paths).toHaveLength(0);
    expect(Number.isFinite(model.y(70))).toBe(true);
    expect(model.yTicks.length).toBeGreaterThan(1);
  });

  it('handles a range of a single day', () => {
    const lone = [point('2026-03-15', 70)];
    const model = buildLineChart({
      ...base,
      xStart: '2026-03-15',
      xEnd: '2026-03-15',
      points: lone,
      segments: [lone],
    });
    expect(model.x('2026-03-15')).toBeGreaterThan(MARGIN.left);
    expect(model.x('2026-03-15')).toBeLessThan(344 - MARGIN.right);
  });

  it('includes a nearby goal in the scale', () => {
    const model = buildLineChart({ ...base, goal: 68, points, segments: [points] });
    expect(model.goalY).not.toBeNull();
    expect(model.goalY!).toBeLessThanOrEqual(model.plotBottom);
    expect(model.goalY!).toBeGreaterThanOrEqual(model.plotTop);
  });

  it('leaves out a distant goal rather than flattening the data', () => {
    const model = buildLineChart({ ...base, goal: 40, points, segments: [points] });
    expect(model.goalY).toBeNull();
    expect(model.yTicks[0]).toBeGreaterThan(60);
  });
});

describe('nearestPointIndex', () => {
  const points = [point('2026-03-01', 70), point('2026-03-10', 71), point('2026-03-30', 72)];
  const { x } = buildLineChart({ ...base, points, segments: [points] });

  it('snaps to the closest date', () => {
    expect(nearestPointIndex(points, x, x('2026-03-01'))).toBe(0);
    expect(nearestPointIndex(points, x, x('2026-03-12'))).toBe(1);
    expect(nearestPointIndex(points, x, x('2026-03-28'))).toBe(2);
  });

  it('clamps touches beyond the plot, and returns -1 with no points', () => {
    expect(nearestPointIndex(points, x, -100)).toBe(0);
    expect(nearestPointIndex(points, x, 9999)).toBe(2);
    expect(nearestPointIndex([], x, 10)).toBe(-1);
  });
});
