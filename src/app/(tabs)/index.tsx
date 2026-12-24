import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getDb } from '@/db/client';
import { startQuickSession } from '@/db/repositories/sessions';
import { formatDate } from '@/domain/dates';
import { formatWeight } from '@/domain/units';
import { NextWorkoutCard } from '@/features/programs/NextWorkoutCard';
import { useActiveEnrollment } from '@/features/programs/useProgramData';
import { useSettings } from '@/features/settings/useSettings';
import { useToday } from '@/features/useToday';
import { useWeightEntries } from '@/features/weight/useWeightEntries';
import { useActiveSession, useRecentSessions } from '@/features/workout/useWorkoutData';
import { useTheme } from '@/theme/useTheme';

export default function TodayScreen() {
  const theme = useTheme();
  const today = useToday();
  const { weightUnit } = useSettings();
  const entries = useWeightEntries();
  const active = useActiveSession();
  const enrollment = useActiveEnrollment();
  const recent = useRecentSessions(5);
  const todayEntry = entries.find((entry) => entry.localDate === today);

  const openWorkout = (sessionId: string) =>
    router.push({ pathname: '/workout/[sessionId]', params: { sessionId } });
  const cardStyle = [styles.card, { backgroundColor: theme.surface, borderColor: theme.border }];

  return (
    <ScrollView style={{ backgroundColor: theme.page }} contentContainerStyle={styles.content}>
      {active ? (
        <Pressable
          testID="resume-workout"
          accessibilityRole="button"
          onPress={() => openWorkout(active.id)}
          style={[styles.primary, { backgroundColor: theme.series1 }]}
        >
          <Text style={styles.primaryLabel}>Resume workout</Text>
          <Text style={styles.primaryDetail}>
            {active.title}, started {formatDate(active.localDate, 'EEE d MMM')}
          </Text>
        </Pressable>
      ) : null}

      <NextWorkoutCard />

      {active ? null : (
        <Pressable
          testID="quick-workout"
          accessibilityRole="button"
          onPress={async () => openWorkout(await startQuickSession(getDb()))}
          style={
            enrollment
              ? [styles.secondary, { borderColor: theme.series1 }]
              : [styles.primary, { backgroundColor: theme.series1 }]
          }
        >
          <Text
            style={
              enrollment
                ? [styles.secondaryLabel, { color: theme.textPrimary }]
                : styles.primaryLabel
            }
          >
            Quick workout
          </Text>
          {enrollment ? null : <Text style={styles.primaryDetail}>Log any exercises you like</Text>}
        </Pressable>
      )}

      <Pressable
        testID="today-weight"
        accessibilityRole="button"
        onPress={() => router.push('/weight')}
        style={cardStyle}
      >
        <Text style={[styles.title, { color: theme.textPrimary }]}>
          {todayEntry ? "Today's weight" : 'Log your weight'}
        </Text>
        <Text style={{ color: theme.textSecondary }}>
          {todayEntry ? formatWeight(todayEntry.weightKg, weightUnit) : 'Nothing logged today'}
        </Text>
      </Pressable>

      {recent.length > 0 ? (
        <View style={styles.section}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Recent workouts</Text>
          {recent.map((session) => (
            <Pressable
              key={session.id}
              testID={`recent-${session.id}`}
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/workout/summary/[sessionId]',
                  params: { sessionId: session.id },
                })
              }
              style={[styles.row, { borderBottomColor: theme.gridline }]}
            >
              <Text style={{ color: theme.textPrimary }}>{session.title}</Text>
              <Text style={{ color: theme.textSecondary }}>
                {formatDate(session.localDate, 'EEE d MMM')}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  primary: { minHeight: 72, borderRadius: 12, padding: 16, gap: 2, justifyContent: 'center' },
  primaryLabel: { color: '#ffffff', fontSize: 18, fontWeight: '600' },
  primaryDetail: { color: '#ffffff', fontSize: 13 },
  secondary: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: { fontSize: 16, fontWeight: '600' },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 16, gap: 4 },
  title: { fontSize: 17, fontWeight: '600' },
  section: { gap: 4 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
