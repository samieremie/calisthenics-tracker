import { scaleLinear } from 'd3-scale';
import { line } from 'd3-shape';
import { addDays, daysBetween, type LocalDate } from '@/domain/dates';

export type ChartPoint = { localDate: LocalDate; value: number; trend: number };

export type LineChartInput = {
  /** Visible points, oldest first. `segments` are the same points split at long gaps. */
  points: readonly ChartPoint[];
  segments: readonly (readonly ChartPoint[])[];
  xStart: LocalDate;
  xEnd: LocalDate;
  /** Target line, in the same unit as the points. */
  goal: number | null;
  /** Smallest y span to draw, so tiny changes aren't exaggerated. */
  minSpan: number;
  width: number;
  height: number;
};

export const MARGIN = { top: 8, right: 12, bottom: 24, left: 44 };

export type LineChartModel = {
  x: (localDate: LocalDate) => number;
  y: (value: number) => number;
  yTicks: number[];
  xTicks: LocalDate[];
  paths: string[];
  /** Null when the goal is too far from the data to draw without flattening it. */
  goalY: number | null;
  plotLeft: number;
  plotRight: number;
  plotTop: number;
  plotBottom: number;
};

/**
 * The y-axis fits the data rather than starting at zero, so a change of 1 kg stays visible. A goal
 * is only included when that doesn't squash the data; otherwise the goal tile still reports it.
 */
function yDomain(
  points: readonly ChartPoint[],
  goal: number | null,
  minSpan: number,
): { domain: [number, number]; goalVisible: boolean } {
  const values = points.flatMap((p) => [p.value, p.trend]);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const reach = Math.max(high - low, minSpan * 2);
  const goalVisible = goal !== null && goal >= low - reach && goal <= high + reach;

  let min = goalVisible ? Math.min(low, goal) : low;
  let max = goalVisible ? Math.max(high, goal) : high;
  if (max - min < minSpan) {
    const centre = (min + max) / 2;
    min = centre - minSpan / 2;
    max = centre + minSpan / 2;
  }
  return { domain: [min, max], goalVisible };
}

export function buildLineChart(input: LineChartInput): LineChartModel {
  const { points, segments, goal, minSpan, width, height } = input;
  // A range of one day would have no width, so give it room on both sides.
  const xStart = input.xStart === input.xEnd ? addDays(input.xStart, -3) : input.xStart;
  const xEnd = input.xStart === input.xEnd ? addDays(input.xEnd, 3) : input.xEnd;
  const plotLeft = MARGIN.left;
  const plotRight = width - MARGIN.right;
  const plotTop = MARGIN.top;
  const plotBottom = height - MARGIN.bottom;

  const totalDays = daysBetween(xStart, xEnd);
  const xScale = scaleLinear().domain([0, totalDays]).range([plotLeft, plotRight]);
  const x = (localDate: LocalDate) => xScale(daysBetween(xStart, localDate));

  const { domain, goalVisible } = yDomain(points, goal, minSpan);
  const yScale = scaleLinear().domain(domain).nice(4).range([plotBottom, plotTop]);
  const y = (value: number) => yScale(value);

  const pathFor = line<ChartPoint>()
    .x((p) => x(p.localDate))
    .y((p) => y(p.trend));

  return {
    x,
    y,
    yTicks: yScale.ticks(4),
    xTicks: [xStart, addDays(xStart, Math.round(totalDays / 2)), xEnd],
    paths: segments.filter((s) => s.length > 1).map((s) => pathFor(s as ChartPoint[]) ?? ''),
    goalY: goalVisible && goal !== null ? y(goal) : null,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
  };
}

/** Index of the point closest to a touch, so the reader never has to land exactly on a mark. */
export function nearestPointIndex(
  points: readonly ChartPoint[],
  x: (localDate: LocalDate) => number,
  touchX: number,
): number {
  let best = -1;
  let bestDistance = Infinity;
  points.forEach((point, index) => {
    const distance = Math.abs(x(point.localDate) - touchX);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}
