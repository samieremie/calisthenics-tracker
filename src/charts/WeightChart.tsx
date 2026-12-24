import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { buildLineChart, nearestPointIndex, type ChartPoint } from './lineChartModel';
import { daysBetween, formatDate, type LocalDate } from '@/domain/dates';
import { useTheme } from '@/theme/useTheme';

const HEIGHT = 220;
/** Beyond this many dots, full-size markers would merge into a band behind the trend line. */
const DENSE_POINTS = 90;

export function WeightChart({
  points,
  segments,
  xStart,
  xEnd,
  goal,
  unit,
  minSpan,
  summary,
}: {
  points: readonly ChartPoint[];
  segments: readonly (readonly ChartPoint[])[];
  xStart: LocalDate;
  xEnd: LocalDate;
  goal: number | null;
  unit: string;
  minSpan: number;
  summary: string;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [selectedDate, setSelectedDate] = useState<LocalDate | null>(null);

  const model = useMemo(
    () =>
      width > 0
        ? buildLineChart({ points, segments, xStart, xEnd, goal, minSpan, width, height: HEIGHT })
        : null,
    [points, segments, xStart, xEnd, goal, minSpan, width],
  );

  const selectAt = (touchX: number) => {
    if (!model) return;
    const index = nearestPointIndex(points, model.x, touchX);
    if (index >= 0) setSelectedDate(points[index].localDate);
  };

  // Horizontal drags scrub the chart, while vertical drags are left for the screen to scroll.
  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-8, 8])
    .failOffsetY([-12, 12])
    .onBegin((event) => selectAt(event.x))
    .onUpdate((event) => selectAt(event.x));
  const tap = Gesture.Tap()
    .runOnJS(true)
    .onEnd((event) => selectAt(event.x));

  const latest = points[points.length - 1];
  const selected = points.find((p) => p.localDate === selectedDate) ?? latest;
  const dotRadius = points.length > DENSE_POINTS ? 2.5 : 4;
  // Past a few months, the day of the month stops being useful on the axis.
  const tickFormat =
    model && daysBetween(model.xTicks[0], model.xTicks[2]) > 180 ? 'MMM yyyy' : 'd MMM';

  return (
    <View style={styles.container}>
      <View style={styles.readout} accessibilityLiveRegion="polite" testID="chart-readout">
        <Text style={[styles.readoutValue, { color: theme.textPrimary }]}>
          {selected.value.toFixed(1)} {unit}
        </Text>
        <Text style={{ color: theme.textSecondary }}>
          Trend {selected.trend.toFixed(1)} · {formatDate(selected.localDate, 'EEE d MMM yyyy')}
        </Text>
      </View>

      <GestureDetector gesture={Gesture.Simultaneous(pan, tap)}>
        <View
          testID="weight-chart"
          accessible
          accessibilityRole="image"
          accessibilityLabel={summary}
          style={{ height: HEIGHT }}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
          {model ? (
            <Svg width={width} height={HEIGHT}>
              {model.yTicks.map((tick) => (
                <Line
                  key={tick}
                  x1={model.plotLeft}
                  x2={model.plotRight}
                  y1={model.y(tick)}
                  y2={model.y(tick)}
                  stroke={theme.gridline}
                  strokeWidth={1}
                />
              ))}
              {model.yTicks.map((tick) => (
                <SvgText
                  key={`label-${tick}`}
                  x={model.plotLeft - 8}
                  y={model.y(tick) + 4}
                  fontSize={11}
                  fill={theme.textMuted}
                  textAnchor="end"
                >
                  {Number.isInteger(tick) ? tick : tick.toFixed(1)}
                </SvgText>
              ))}
              <Line
                x1={model.plotLeft}
                x2={model.plotRight}
                y1={model.plotBottom}
                y2={model.plotBottom}
                stroke={theme.axis}
                strokeWidth={1}
              />
              {model.xTicks.map((tick, index) => (
                <SvgText
                  key={`x-${index}`}
                  x={model.x(tick)}
                  y={HEIGHT - 6}
                  fontSize={11}
                  fill={theme.textMuted}
                  textAnchor={index === 0 ? 'start' : index === 2 ? 'end' : 'middle'}
                >
                  {formatDate(tick, tickFormat)}
                </SvgText>
              ))}

              {model.goalY !== null ? (
                <>
                  <Line
                    x1={model.plotLeft}
                    x2={model.plotRight}
                    y1={model.goalY}
                    y2={model.goalY}
                    stroke={theme.textSecondary}
                    strokeWidth={1}
                  />
                  <SvgText
                    x={model.plotRight}
                    y={model.goalY - 4}
                    fontSize={11}
                    fill={theme.textSecondary}
                    textAnchor="end"
                  >
                    Goal
                  </SvgText>
                </>
              ) : null}

              {points.map((point) => (
                <Circle
                  key={point.localDate}
                  cx={model.x(point.localDate)}
                  cy={model.y(point.value)}
                  r={dotRadius}
                  fill={theme.textMuted}
                  opacity={0.55}
                />
              ))}

              {model.paths.map((path, index) => (
                <Path
                  key={index}
                  d={path}
                  fill="none"
                  stroke={theme.series1}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}

              <Line
                x1={model.x(selected.localDate)}
                x2={model.x(selected.localDate)}
                y1={model.plotTop}
                y2={model.plotBottom}
                stroke={theme.axis}
                strokeWidth={1}
              />
              <Circle
                cx={model.x(selected.localDate)}
                cy={model.y(selected.trend)}
                r={4}
                fill={theme.series1}
                stroke={theme.surface}
                strokeWidth={2}
              />
            </Svg>
          ) : null}
        </View>
      </GestureDetector>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.textMuted }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>Entries</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendLine, { backgroundColor: theme.series1 }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>7-day trend</Text>
        </View>
        {model?.goalY !== null && goal !== null ? (
          <View style={styles.legendItem}>
            <View style={[styles.legendGoal, { backgroundColor: theme.textSecondary }]} />
            <Text style={[styles.legendText, { color: theme.textSecondary }]}>Goal</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  readout: { minHeight: 48 },
  readoutValue: { fontSize: 20, fontWeight: '600' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4, opacity: 0.55 },
  legendLine: { width: 16, height: 2, borderRadius: 1 },
  legendGoal: { width: 16, height: 1 },
  legendText: { fontSize: 12 },
});
