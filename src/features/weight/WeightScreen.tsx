import { Link } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { WeightChart } from '@/charts/WeightChart';
import { confirmDestructive } from '@/components/confirm';
import { SegmentedControl } from '@/components/SegmentedControl';
import { StatTile } from '@/components/StatTile';
import { getDb } from '@/db/client';
import { deleteWeightEntry, saveWeightEntry, type WeightEntry } from '@/db/repositories/weight';
import { formatDate } from '@/domain/dates';
import { formatWeight, formatWeightDelta, kgToUnit } from '@/domain/units';
import {
  compareMonth,
  compareWeek,
  computeTrend,
  rangeStart,
  splitAtGaps,
  type PeriodComparison,
  type WeightRange,
} from '@/domain/weightTrend';
import { useTheme } from '@/theme/useTheme';
import { useSettings } from '../settings/useSettings';
import { useToday } from '../useToday';
import { useWeightEntries } from './useWeightEntries';
import { WeightForm } from './WeightForm';

const RANGES: { value: WeightRange; label: string }[] = [
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '1y', label: '1 year' },
  { value: 'all', label: 'All' },
];

export function WeightScreen() {
  const theme = useTheme();
  const today = useToday();
  const settings = useSettings();
  const entries = useWeightEntries();
  const unit = settings.weightUnit;
  const goalKg = settings.goalWeightKg;

  const [date, setDate] = useState(today);
  const [range, setRange] = useState<WeightRange>('90d');
  const listRef = useRef<FlatList<WeightEntry>>(null);

  const byDate = useMemo(() => new Map(entries.map((e) => [e.localDate, e])), [entries]);
  const newestFirst = useMemo(() => [...entries].reverse(), [entries]);
  // The trend is computed over everything, so a range starts with an accurate average.
  const trend = useMemo(() => computeTrend(entries), [entries]);

  const chart = useMemo(() => {
    const start = rangeStart(range, today);
    const visible = trend
      .filter((p) => start === null || p.localDate >= start)
      .map((p) => ({
        localDate: p.localDate,
        value: kgToUnit(p.weightKg, unit),
        trend: kgToUnit(p.trendKg, unit),
      }));
    return {
      points: visible,
      segments: splitAtGaps(visible),
      xStart: start ?? visible[0]?.localDate ?? today,
    };
  }, [trend, range, today, unit]);

  const latest = trend[trend.length - 1];
  const previous = trend[trend.length - 2];
  const week = useMemo(
    () => compareWeek(entries, today, settings.weekStart),
    [entries, today, settings.weekStart],
  );
  const month = useMemo(() => compareMonth(entries, today), [entries, today]);

  const selectDate = (next: string) => {
    setDate(next);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const existing = byDate.get(date);
  const onDelete = () =>
    confirmDestructive(
      'Delete this entry?',
      `${formatWeight(existing!.weightKg, unit)} on ${formatDate(date)}`,
      'Delete',
      () => void deleteWeightEntry(getDb(), date),
    );

  const periodDetail = (comparison: PeriodComparison, label: string) =>
    comparison.delta === null
      ? `No ${label} to compare`
      : `${formatWeightDelta(comparison.delta, unit)} vs ${label}`;

  const header = (
    <View style={styles.header}>
      <WeightForm
        date={date}
        today={today}
        unit={unit}
        existing={existing}
        onDateChange={setDate}
        onSave={(entry) => saveWeightEntry(getDb(), { localDate: date, ...entry })}
        onDelete={onDelete}
      />

      {latest ? (
        <>
          <View style={styles.tiles}>
            <StatTile
              label="Latest"
              value={formatWeight(latest.weightKg, unit)}
              detail={
                previous
                  ? `${formatWeightDelta(latest.weightKg - previous.weightKg, unit)} since last entry`
                  : 'First entry'
              }
            />
            <StatTile
              label="To goal"
              value={goalKg === null ? 'Not set' : formatWeightDelta(goalKg - latest.trendKg, unit)}
              detail={goalKg === null ? undefined : `Goal ${formatWeight(goalKg, unit)}`}
            />
            <StatTile
              label="This week, average"
              value={week.average === null ? '–' : formatWeight(week.average, unit)}
              detail={periodDetail(week, 'last week')}
            />
            <StatTile
              label="This month, average"
              value={month.average === null ? '–' : formatWeight(month.average, unit)}
              detail={periodDetail(month, 'last month')}
            />
          </View>

          <Link href="/settings" asChild>
            <Pressable accessibilityRole="link" testID="goal-link" style={styles.goalLink}>
              <Text style={{ color: theme.series1 }}>
                {goalKg === null ? 'Set a goal weight' : 'Change goal weight'}
              </Text>
            </Pressable>
          </Link>

          <SegmentedControl
            options={RANGES}
            value={range}
            onChange={setRange}
            accessibilityLabel="Chart range"
          />

          {chart.points.length > 0 ? (
            <View
              style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <WeightChart
                key={range}
                points={chart.points}
                segments={chart.segments}
                xStart={chart.xStart}
                xEnd={today}
                goal={goalKg === null ? null : kgToUnit(goalKg, unit)}
                unit={unit}
                minSpan={kgToUnit(2, unit)}
                summary={chartSummary(chart.points, unit)}
              />
            </View>
          ) : (
            <Text style={{ color: theme.textSecondary }}>
              No entries in this range. Choose a longer one to see your history.
            </Text>
          )}

          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>History</Text>
        </>
      ) : (
        <View style={styles.empty}>
          <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>No entries yet</Text>
          <Text style={{ color: theme.textSecondary }}>
            Log your weight above. Your trend, averages and chart will appear here.
          </Text>
        </View>
      )}
    </View>
  );

  return (
    <FlatList
      ref={listRef}
      style={{ backgroundColor: theme.page }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
      data={newestFirst}
      keyExtractor={(item) => item.localDate}
      ListHeaderComponent={header}
      renderItem={({ item }) => {
        const index = entries.indexOf(item);
        const before = index > 0 ? entries[index - 1] : undefined;
        return (
          <Pressable
            testID={`history-${item.localDate}`}
            accessibilityRole="button"
            accessibilityHint="Opens this entry to edit it"
            onPress={() => selectDate(item.localDate)}
            style={[
              styles.row,
              { borderBottomColor: theme.gridline },
              item.localDate === date && { backgroundColor: theme.surface },
            ]}
          >
            <View style={styles.rowMain}>
              <Text style={{ color: theme.textPrimary }}>{formatDate(item.localDate)}</Text>
              {item.note ? (
                <Text numberOfLines={2} style={[styles.rowNote, { color: theme.textSecondary }]}>
                  {item.note}
                </Text>
              ) : null}
            </View>
            <View style={styles.rowValues}>
              <Text style={[styles.rowWeight, { color: theme.textPrimary }]}>
                {formatWeight(item.weightKg, unit)}
              </Text>
              {before ? (
                <Text style={[styles.rowNote, { color: theme.textSecondary }]}>
                  {formatWeightDelta(item.weightKg - before.weightKg, unit)}
                </Text>
              ) : null}
            </View>
          </Pressable>
        );
      }}
    />
  );
}

function chartSummary(points: readonly { value: number; trend: number }[], unit: string): string {
  const first = points[0];
  const last = points[points.length - 1];
  const change = last.trend - first.trend;
  const direction = change > 0 ? 'up' : change < 0 ? 'down' : 'unchanged';
  const amount = direction === 'unchanged' ? '' : ` ${Math.abs(change).toFixed(1)} ${unit}`;
  return `Weight chart. Trend ${direction}${amount} in this range, now ${last.trend.toFixed(1)} ${unit}.`;
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32 },
  header: { gap: 16, marginBottom: 8 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12 },
  goalLink: { minHeight: 44, justifyContent: 'center' },
  sectionTitle: { fontSize: 17, fontWeight: '600' },
  empty: { gap: 4, paddingVertical: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 52,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowMain: { flex: 1, justifyContent: 'center' },
  rowValues: { alignItems: 'flex-end', justifyContent: 'center' },
  rowWeight: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  rowNote: { fontSize: 13 },
});
