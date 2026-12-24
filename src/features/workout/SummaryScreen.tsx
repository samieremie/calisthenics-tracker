import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatTile } from '@/components/StatTile';
import { getDb } from '@/db/client';
import { saveSessionReview, type Session } from '@/db/repositories/sessions';
import { formatDate } from '@/domain/dates';
import { formatWeight } from '@/domain/units';
import {
  elapsedSeconds,
  formatDuration,
  formatSet,
  labelSets,
  summarizeSets,
} from '@/domain/workout';
import { useTheme } from '@/theme/useTheme';
import { useEnrollment } from '../programs/useProgramData';
import { useSettings } from '../settings/useSettings';
import { useExerciseMap, useSessionData } from './useWorkoutData';

const EFFORT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function Review({ session }: { session: Session }) {
  const theme = useTheme();
  const db = getDb();
  const [notes, setNotes] = useState(session.notes ?? '');

  const saveEffort = (effort: number) =>
    void saveSessionReview(db, session.id, {
      effort: session.effort === effort ? null : effort,
      notes,
    });

  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
        How hard was it? (1 easy, 10 maximum)
      </Text>
      <View style={styles.effortRow} accessibilityRole="radiogroup">
        {EFFORT_LEVELS.map((level) => {
          const selected = session.effort === level;
          return (
            <Pressable
              key={level}
              testID={`effort-${level}`}
              accessibilityRole="radio"
              accessibilityLabel={`Effort ${level}`}
              accessibilityState={{ selected }}
              onPress={() => saveEffort(level)}
              style={StyleSheet.flatten([
                styles.effort,
                { borderColor: theme.axis },
                selected && { backgroundColor: theme.series1, borderColor: theme.series1 },
              ])}
            >
              <Text style={{ color: selected ? '#ffffff' : theme.textPrimary }}>{level}</Text>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        testID="session-notes"
        accessibilityLabel="Workout notes"
        value={notes}
        // Saved on every change, so tapping Done straight after typing can't lose the note.
        onChangeText={(value) => {
          setNotes(value);
          void saveSessionReview(db, session.id, { effort: session.effort, notes: value });
        }}
        multiline
        maxLength={1000}
        placeholder="Notes (optional)"
        placeholderTextColor={theme.textMuted}
        style={[styles.notes, { color: theme.textPrimary, borderColor: theme.gridline }]}
      />
    </View>
  );
}

export function SummaryScreen({ sessionId }: { sessionId: string }) {
  const theme = useTheme();
  const { weightUnit: unit } = useSettings();
  const exerciseMap = useExerciseMap();
  const { session, loaded, entries, setsByEntry } = useSessionData(sessionId);
  const enrollment = useEnrollment(session?.enrollmentId);

  if (!loaded) return <View style={[styles.fill, { backgroundColor: theme.page }]} />;
  if (!session || session.status === 'discarded') return <Redirect href="/" />;

  const totals = summarizeSets([...setsByEntry.values()].flat());
  const duration = session.endedAt ? elapsedSeconds(session.startedAt, session.endedAt) : 0;

  return (
    <ScrollView
      style={{ backgroundColor: theme.page }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text testID="summary-title" style={[styles.title, { color: theme.textPrimary }]}>
        {session.title}
      </Text>
      <Text style={{ color: theme.textSecondary }}>{formatDate(session.localDate)}</Text>

      <View style={styles.tiles}>
        <StatTile label="Time" value={formatDuration(duration)} />
        <StatTile label="Working sets" value={String(totals.workingSets)} />
        <StatTile label="Total reps" value={String(totals.totalReps)} />
        <StatTile label="Total hold time" value={formatDuration(totals.totalHoldS)} />
        {totals.loadVolumeKg > 0 ? (
          <StatTile
            label="Load volume"
            value={formatWeight(totals.loadVolumeKg, unit)}
            detail="Reps x added weight"
          />
        ) : null}
      </View>

      {enrollment?.status === 'completed' ? (
        <Text testID="program-complete" style={[styles.sectionTitle, { color: theme.textPrimary }]}>
          ✓ Program complete. Well done! Choose your next one in the Programs tab.
        </Text>
      ) : null}

      <Review key={session.id} session={session} />

      {entries.map((entry) => {
        const sets = setsByEntry.get(entry.id) ?? [];
        if (sets.length === 0) return null;
        const labels = labelSets(sets);
        return (
          <View
            key={entry.id}
            style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
              {exerciseMap.get(entry.exerciseId)?.name}
            </Text>
            {sets.map((set, index) => (
              <Text key={set.id} style={{ color: theme.textSecondary }}>
                {set.isWarmup ? 'Warm-up' : `Set ${labels[index]}`}: {formatSet(set, unit)}
              </Text>
            ))}
          </View>
        );
      })}

      <Pressable
        testID="summary-done"
        accessibilityRole="button"
        onPress={() => router.replace('/')}
        style={[styles.done, { backgroundColor: theme.series1 }]}
      >
        <Text style={styles.doneLabel}>Done</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '600' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  section: { gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '600' },
  effortRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  effort: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notes: {
    minHeight: 72,
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    textAlignVertical: 'top',
  },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12, gap: 4 },
  done: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  doneLabel: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
