import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { confirmDestructive } from '@/components/confirm';
import { getDb } from '@/db/client';
import { skipNextDay, startNextSession } from '@/db/repositories/programs';
import { formatDate } from '@/domain/dates';
import { parseWeekdays, trainingDayInfo } from '@/domain/programs';
import { useTheme } from '@/theme/useTheme';
import { useToday } from '../useToday';
import { useActiveSession, useExerciseMap } from '../workout/useWorkoutData';
import { useActiveEnrollment, useProgramTree } from './useProgramData';

export function NextWorkoutCard() {
  const theme = useTheme();
  const today = useToday();
  const enrollment = useActiveEnrollment();
  const activeSession = useActiveSession();
  const exerciseMap = useExerciseMap();
  const { program, tree } = useProgramTree(enrollment?.programId);
  if (!enrollment || !program) return null;

  const week = tree.find((candidate) =>
    candidate.days.some(({ day }) => day.id === enrollment.nextProgramDayId),
  );
  const next = week?.days.find(({ day }) => day.id === enrollment.nextProgramDayId);
  if (!week || !next) return null;

  const schedule = trainingDayInfo(today, parseWeekdays(enrollment.trainingWeekdays));
  const scheduleText =
    enrollment.startedOn > today
      ? `Scheduled to start ${formatDate(enrollment.startedOn, 'EEE d MMM')}`
      : schedule.isTrainingDay
        ? 'Training day'
        : schedule.nextTrainingDate
          ? `Rest day. Next training day is ${formatDate(schedule.nextTrainingDate, 'EEE d MMM')}`
          : 'Rest day';

  const skip = () =>
    confirmDestructive(
      'Skip this workout?',
      `${next.day.title} won't be logged, and the program moves on to its next workout.`,
      'Skip',
      () => void skipNextDay(getDb(), enrollment.id),
    );

  return (
    <View
      testID="next-workout"
      style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <Text style={{ color: theme.textSecondary }}>{program.name}</Text>
      <Text testID="next-title" style={[styles.title, { color: theme.textPrimary }]}>
        {next.day.title}
      </Text>
      <Text style={{ color: theme.textSecondary }}>
        Week {week.week.weekNumber} of {tree.length}
        {week.week.isDeload ? ' · Deload week' : ''}
      </Text>
      <Text style={{ color: theme.textPrimary }}>
        {next.items.map((item) => exerciseMap.get(item.exerciseId)?.name ?? '').join(', ')}
      </Text>
      <Text testID="next-schedule" style={{ color: theme.textSecondary }}>
        {scheduleText}
      </Text>
      {activeSession ? (
        <Text style={{ color: theme.textSecondary }}>
          Finish your current workout to start this one.
        </Text>
      ) : (
        <>
          <Pressable
            testID="start-next"
            accessibilityRole="button"
            onPress={async () => {
              const sessionId = await startNextSession(getDb(), enrollment.id);
              if (sessionId) {
                router.push({ pathname: '/workout/[sessionId]', params: { sessionId } });
              }
            }}
            style={[styles.start, { backgroundColor: theme.series1 }]}
          >
            <Text style={styles.startLabel}>Start workout</Text>
          </Pressable>
          <Pressable
            testID="skip-next"
            accessibilityRole="button"
            onPress={skip}
            style={styles.skip}
          >
            <Text style={{ color: theme.textSecondary }}>Skip this workout</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 16, gap: 6 },
  title: { fontSize: 20, fontWeight: '600' },
  start: {
    minHeight: 48,
    marginTop: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startLabel: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  skip: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
