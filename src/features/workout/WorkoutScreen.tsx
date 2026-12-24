import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { confirmDestructive } from '@/components/confirm';
import { getDb } from '@/db/client';
import { discardSession, finishSession } from '@/db/repositories/sessions';
import { elapsedSeconds, formatDuration, summarizeSets } from '@/domain/workout';
import { useTheme } from '@/theme/useTheme';
import { restTimerStore } from '../restTimer/instance';
import { RestTimerBar } from '../restTimer/RestTimerBar';
import { useSettings } from '../settings/useSettings';
import { ExerciseCard } from './ExerciseCard';
import { useExerciseMap, useSessionData } from './useWorkoutData';

/** Worked out from the start time, so it stays right after the app is reopened. */
function ElapsedTime({ startedAt }: { startedAt: string }) {
  const theme = useTheme();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <Text testID="elapsed" style={[styles.elapsed, { color: theme.textSecondary }]}>
      {formatDuration(elapsedSeconds(startedAt, now))}
    </Text>
  );
}

function KeepScreenAwake() {
  useKeepAwake('workout');
  return null;
}

export function WorkoutScreen({ sessionId }: { sessionId: string }) {
  const theme = useTheme();
  const db = getDb();
  const {
    weightUnit: unit,
    defaultRestSeconds,
    timerSound,
    keepAwake,
    restAlertsAsked,
  } = useSettings();
  const exerciseMap = useExerciseMap();
  const { session, loaded, entries, setsByEntry } = useSessionData(sessionId);

  // A rest that was running when the app closed carries on, since it's based on an end time.
  useEffect(() => {
    void restTimerStore.getState().restore(timerSound);
  }, [timerSound]);

  if (!loaded) return <View style={[styles.fill, { backgroundColor: theme.page }]} />;
  if (!session || session.status === 'discarded') return <Redirect href="/" />;
  if (session.status === 'completed') {
    return <Redirect href={{ pathname: '/workout/summary/[sessionId]', params: { sessionId } }} />;
  }

  const discard = () =>
    confirmDestructive(
      'Discard this workout?',
      'Anything logged in it will be removed from your history.',
      'Discard',
      () => {
        restTimerStore.getState().skip();
        void discardSession(db, sessionId);
        router.replace('/');
      },
    );

  const finish = async () => {
    const allSets = [...setsByEntry.values()].flat();
    if (summarizeSets(allSets).workingSets === 0) {
      confirmDestructive(
        'Nothing to save',
        'No working sets are logged, so this workout will be discarded.',
        'Discard',
        () => {
          restTimerStore.getState().skip();
          void discardSession(db, sessionId);
          router.replace('/');
        },
      );
      return;
    }
    restTimerStore.getState().skip();
    await finishSession(db, sessionId);
    router.replace({ pathname: '/workout/summary/[sessionId]', params: { sessionId } });
  };

  return (
    <View style={[styles.fill, { backgroundColor: theme.page }]}>
      {keepAwake ? <KeepScreenAwake /> : null}
      <ScrollView
        style={{ backgroundColor: theme.page }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <Stack.Screen options={{ title: session.title }} />
        <ElapsedTime startedAt={session.startedAt} />

        {entries.length === 0 ? (
          <Text style={{ color: theme.textSecondary }}>
            Add your first exercise to start logging sets.
          </Text>
        ) : null}

        {entries.map((entry, index) => {
          const exercise = exerciseMap.get(entry.exerciseId);
          if (!exercise) return null;
          return (
            <ExerciseCard
              key={entry.id}
              entry={entry}
              exercise={exercise}
              sets={setsByEntry.get(entry.id) ?? []}
              sessionId={sessionId}
              unit={unit}
              isFirst={index === 0}
              isLast={index === entries.length - 1}
              onSetLogged={(restSeconds) => {
                // A rest of zero in a program means go straight on, so no timer runs.
                const seconds = restSeconds ?? defaultRestSeconds;
                if (seconds > 0) restTimerStore.getState().start(seconds, timerSound);
                else restTimerStore.getState().skip();
              }}
            />
          );
        })}

        <Pressable
          testID="add-exercise"
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/workout/add-exercise', params: { sessionId } })}
          style={[styles.secondary, { borderColor: theme.series1 }]}
        >
          <Text style={[styles.secondaryLabel, { color: theme.textPrimary }]}>+ Add exercise</Text>
        </Pressable>

        <Pressable
          testID="finish-workout"
          accessibilityRole="button"
          onPress={finish}
          style={[styles.primary, { backgroundColor: theme.series1 }]}
        >
          <Text style={styles.primaryLabel}>Finish workout</Text>
        </Pressable>

        <Pressable
          testID="discard-workout"
          accessibilityRole="button"
          onPress={discard}
          style={styles.discard}
        >
          <Text style={{ color: theme.critical }}>Discard workout</Text>
        </Pressable>
      </ScrollView>
      <RestTimerBar alertsAsked={restAlertsAsked} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  elapsed: { fontSize: 15, fontVariant: ['tabular-nums'] },
  primary: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  primaryLabel: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  secondary: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: { fontSize: 16, fontWeight: '600' },
  discard: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
