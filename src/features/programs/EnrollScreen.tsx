import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { confirmDestructive } from '@/components/confirm';
import { getDb } from '@/db/client';
import { endEnrollment, enroll } from '@/db/repositories/programs';
import { addDays, formatDate } from '@/domain/dates';
import { useTheme } from '@/theme/useTheme';
import { useSettings } from '../settings/useSettings';
import { useToday } from '../useToday';
import { useActiveEnrollment, useProgramTree } from './useProgramData';

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];
const SUNDAY_FIRST = [0, 1, 2, 3, 4, 5, 6];

export function EnrollScreen({ programId }: { programId: string }) {
  const theme = useTheme();
  const today = useToday();
  const { weekStart } = useSettings();
  const active = useActiveEnrollment();
  const { program, tree } = useProgramTree(programId);
  const [weekdays, setWeekdays] = useState<number[]>([1, 3, 5]);
  const [startDate, setStartDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startedOn = startDate ?? today;

  const toggle = (day: number) => {
    setWeekdays(weekdays.includes(day) ? weekdays.filter((d) => d !== day) : [...weekdays, day]);
    setError(null);
  };

  const begin = async () => {
    const result = await enroll(getDb(), { programId, startedOn, weekdays });
    if (result.ok) {
      router.dismissAll();
      router.replace('/');
    } else if (result.reason === 'no-weekdays') {
      setError('Choose at least one training day');
    } else if (result.reason === 'no-workouts') {
      setError('This program has no workouts yet');
    } else {
      setError('Another program is already running');
    }
  };

  const submit = () => {
    if (weekdays.length === 0) {
      setError('Choose at least one training day');
    } else if (active) {
      confirmDestructive(
        'End your current program?',
        'Only one program runs at a time. Your logged workouts are kept.',
        'End and start',
        () => {
          void endEnrollment(getDb(), active.id).then(begin);
        },
      );
    } else {
      void begin();
    }
  };

  const days = tree.reduce((total, week) => total + week.days.length, 0);

  return (
    <ScrollView style={{ backgroundColor: theme.page }} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: theme.textPrimary }]}>{program?.name}</Text>
      <Text style={{ color: theme.textSecondary }}>
        {tree.length} {tree.length === 1 ? 'week' : 'weeks'}, {days}{' '}
        {days === 1 ? 'workout' : 'workouts'}
      </Text>

      <Text style={[styles.label, { color: theme.textPrimary }]}>Training days</Text>
      <View style={styles.chips}>
        {(weekStart === 'sunday' ? SUNDAY_FIRST : MONDAY_FIRST).map((day) => (
          <Chip
            key={day}
            testID={`weekday-${day}`}
            label={WEEKDAY_NAMES[day]}
            selected={weekdays.includes(day)}
            onPress={() => toggle(day)}
          />
        ))}
      </View>
      <Text style={{ color: theme.textSecondary }}>
        These only guide your week. If you miss a day, your next workout simply waits for you.
      </Text>

      <Text style={[styles.label, { color: theme.textPrimary }]}>Start date</Text>
      <View style={styles.dateRow}>
        <Pressable
          testID="start-earlier"
          accessibilityRole="button"
          accessibilityLabel="One day earlier"
          accessibilityState={{ disabled: startedOn <= today }}
          disabled={startedOn <= today}
          onPress={() => setStartDate(addDays(startedOn, -1))}
          style={styles.dateButton}
        >
          <Text
            style={[
              styles.dateArrow,
              { color: startedOn <= today ? theme.gridline : theme.textPrimary },
            ]}
          >
            ‹
          </Text>
        </Pressable>
        <Text testID="start-date" style={[styles.dateLabel, { color: theme.textPrimary }]}>
          {startedOn === today ? `Today, ${formatDate(today, 'd MMM')}` : formatDate(startedOn)}
        </Text>
        <Pressable
          testID="start-later"
          accessibilityRole="button"
          accessibilityLabel="One day later"
          onPress={() => setStartDate(addDays(startedOn, 1))}
          style={styles.dateButton}
        >
          <Text style={[styles.dateArrow, { color: theme.textPrimary }]}>›</Text>
        </Pressable>
      </View>

      {error ? (
        <Text testID="enroll-error" accessibilityRole="alert" style={{ color: theme.textPrimary }}>
          ⚠ {error}
        </Text>
      ) : null}

      <Pressable
        testID="enroll-submit"
        accessibilityRole="button"
        onPress={submit}
        style={[styles.primary, { backgroundColor: theme.series1 }]}
      >
        <Text style={styles.primaryLabel}>Start program</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '600' },
  label: { fontSize: 15, fontWeight: '600', marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dateArrow: { fontSize: 28 },
  dateLabel: { fontSize: 16, fontWeight: '600' },
  primary: {
    minHeight: 48,
    marginTop: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
