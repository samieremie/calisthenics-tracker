import { Redirect, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { confirmDestructive } from '@/components/confirm';
import { getDb } from '@/db/client';
import { duplicateProgram, endEnrollment, removeProgram } from '@/db/repositories/programs';
import { formatRest, formatTargets, resolveTargets } from '@/domain/programs';
import { useTheme } from '@/theme/useTheme';
import { useSettings } from '../settings/useSettings';
import { useExerciseMap } from '../workout/useWorkoutData';
import { useActiveEnrollment, useProgramTree } from './useProgramData';

export function ProgramDetailScreen({ programId }: { programId: string }) {
  const theme = useTheme();
  const { weightUnit: unit } = useSettings();
  const exerciseMap = useExerciseMap();
  const enrollment = useActiveEnrollment();
  const { program, loaded, tree } = useProgramTree(programId);

  if (!loaded) return <View style={[styles.fill, { backgroundColor: theme.page }]} />;
  if (!program || program.archivedAt) return <Redirect href="/programs" />;

  const isRunning = enrollment?.programId === programId;
  const hasWorkouts = tree.some(({ days }) => days.some(({ items }) => items.length > 0));
  const isStarter = program.source === 'starter';

  const end = () =>
    confirmDestructive(
      'End this program?',
      'Your logged workouts are kept. The program stops suggesting a next workout.',
      'End program',
      () => enrollment && void endEnrollment(getDb(), enrollment.id),
    );

  const remove = () =>
    confirmDestructive(
      `Delete ${program.name}?`,
      'Your logged workouts are kept.',
      'Delete',
      () => {
        void removeProgram(getDb(), programId).then(() => router.back());
      },
    );

  const copy = async () => {
    const id = await duplicateProgram(getDb(), programId);
    router.replace({ pathname: '/programs/[id]/edit', params: { id } });
  };

  return (
    <ScrollView style={{ backgroundColor: theme.page }} contentContainerStyle={styles.content}>
      <Text testID="program-title" style={[styles.title, { color: theme.textPrimary }]}>
        {program.name}
      </Text>
      <Text style={{ color: theme.textSecondary }}>
        {tree.length} {tree.length === 1 ? 'week' : 'weeks'}
        {isRunning ? ' · Currently running' : ''}
      </Text>

      {isRunning ? (
        <Pressable
          testID="end-program"
          accessibilityRole="button"
          onPress={end}
          style={[styles.secondary, { borderColor: theme.axis }]}
        >
          <Text style={[styles.secondaryLabel, { color: theme.textPrimary }]}>End program</Text>
        </Pressable>
      ) : (
        <Pressable
          testID="start-program"
          accessibilityRole="button"
          accessibilityState={{ disabled: !hasWorkouts }}
          disabled={!hasWorkouts}
          onPress={() =>
            router.push({ pathname: '/programs/[id]/enroll', params: { id: programId } })
          }
          style={[styles.primary, { backgroundColor: hasWorkouts ? theme.series1 : theme.axis }]}
        >
          <Text style={styles.primaryLabel}>Start this program</Text>
        </Pressable>
      )}
      {!hasWorkouts ? (
        <Text style={{ color: theme.textSecondary }}>
          Add at least one workout with an exercise to start this program.
        </Text>
      ) : null}

      <View style={styles.actions}>
        {isStarter ? null : (
          <Pressable
            testID="edit-program"
            accessibilityRole="button"
            onPress={() =>
              router.push({ pathname: '/programs/[id]/edit', params: { id: programId } })
            }
            style={[styles.secondary, styles.flex, { borderColor: theme.axis }]}
          >
            <Text style={[styles.secondaryLabel, { color: theme.textPrimary }]}>Edit</Text>
          </Pressable>
        )}
        <Pressable
          testID="copy-program"
          accessibilityRole="button"
          onPress={copy}
          style={[styles.secondary, styles.flex, { borderColor: theme.axis }]}
        >
          <Text style={[styles.secondaryLabel, { color: theme.textPrimary }]}>
            {isStarter ? 'Copy and edit' : 'Make a copy'}
          </Text>
        </Pressable>
      </View>

      {tree.map(({ week, days }) => (
        <View key={week.id} style={styles.week}>
          <Text style={[styles.weekTitle, { color: theme.textPrimary }]}>
            Week {week.weekNumber}
            {week.isDeload ? ' · Deload' : ''}
          </Text>
          {days.length === 0 ? (
            <Text style={{ color: theme.textSecondary }}>No workouts this week</Text>
          ) : null}
          {days.map(({ day, items }) => (
            <View
              key={day.id}
              style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <Text style={[styles.dayTitle, { color: theme.textPrimary }]}>
                {day.title}
                {enrollment?.nextProgramDayId === day.id ? ' · Next' : ''}
              </Text>
              {items.map((item) => {
                const exercise = exerciseMap.get(item.exerciseId);
                if (!exercise) return null;
                return (
                  <View key={item.id} style={styles.item}>
                    <Text style={{ color: theme.textPrimary }}>{exercise.name}</Text>
                    <Text style={{ color: theme.textSecondary }}>
                      {formatTargets(
                        resolveTargets(item, week.isDeload),
                        exercise.trackingType,
                        unit,
                      )}{' '}
                      · {formatRest(item.restSeconds)}
                    </Text>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      ))}

      {isStarter || isRunning ? null : (
        <Pressable
          testID="delete-program"
          accessibilityRole="button"
          onPress={remove}
          style={styles.delete}
        >
          <Text style={{ color: theme.critical }}>Delete program</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '600' },
  primary: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  primaryLabel: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  secondary: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: { fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8 },
  week: { gap: 8 },
  weekTitle: { fontSize: 17, fontWeight: '600', marginTop: 8 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12, gap: 8 },
  dayTitle: { fontWeight: '600' },
  item: { gap: 1 },
  delete: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
