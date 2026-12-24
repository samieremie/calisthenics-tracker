import { asc, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { confirmDestructive } from '@/components/confirm';
import { SegmentedControl } from '@/components/SegmentedControl';
import type { ExercisePattern, TrackingType } from '@/content/exercises';
import { getDb } from '@/db/client';
import { archiveExercise, createExercise, type Exercise } from '@/db/repositories/exercises';
import { exercises } from '@/db/schema';
import { useTheme } from '@/theme/useTheme';

const PATTERNS: { value: ExercisePattern; label: string }[] = [
  { value: 'push', label: 'Push' },
  { value: 'pull', label: 'Pull' },
  { value: 'legs', label: 'Legs' },
  { value: 'core', label: 'Core' },
  { value: 'skill', label: 'Skill' },
  { value: 'mobility', label: 'Mobility' },
];
const TRACKING: { value: TrackingType; label: string }[] = [
  { value: 'reps', label: 'Reps' },
  { value: 'hold', label: 'Timed hold' },
];

function Chip({
  label,
  selected,
  testID,
  onPress,
}: {
  label: string;
  selected: boolean;
  testID: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={StyleSheet.flatten([
        styles.chip,
        { borderColor: theme.axis },
        selected && { backgroundColor: theme.series1, borderColor: theme.series1 },
      ])}
    >
      <Text style={{ color: selected ? '#ffffff' : theme.textPrimary }}>{label}</Text>
    </Pressable>
  );
}

function CreateExerciseForm({
  initialName,
  onCreated,
  onCancel,
}: {
  initialName: string;
  onCreated: (id: string) => void;
  onCancel: () => void;
}) {
  const theme = useTheme();
  const [name, setName] = useState(initialName);
  const [pattern, setPattern] = useState<ExercisePattern>('push');
  const [trackingType, setTrackingType] = useState<TrackingType>('reps');
  const [supportsLoad, setSupportsLoad] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const result = await createExercise(getDb(), { name, pattern, trackingType, supportsLoad });
    if (result.ok) onCreated(result.id);
    else setError(result.message);
  };

  return (
    <View style={[styles.form, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Text style={[styles.formTitle, { color: theme.textPrimary }]}>New exercise</Text>
      <TextInput
        testID="new-exercise-name"
        accessibilityLabel="Exercise name"
        value={name}
        onChangeText={(value) => {
          setName(value);
          setError(null);
        }}
        maxLength={60}
        placeholder="Name"
        placeholderTextColor={theme.textMuted}
        style={[styles.input, { color: theme.textPrimary, borderColor: theme.axis }]}
      />
      <SegmentedControl
        options={TRACKING}
        value={trackingType}
        onChange={setTrackingType}
        accessibilityLabel="How it's measured"
      />
      <View style={styles.chips}>
        {PATTERNS.map((option) => (
          <Chip
            key={option.value}
            testID={`new-pattern-${option.value}`}
            label={option.label}
            selected={pattern === option.value}
            onPress={() => setPattern(option.value)}
          />
        ))}
      </View>
      <Pressable
        testID="new-exercise-load"
        accessibilityRole="checkbox"
        accessibilityState={{ checked: supportsLoad }}
        onPress={() => setSupportsLoad(!supportsLoad)}
        style={styles.checkbox}
      >
        <Text style={{ color: theme.textPrimary }}>
          {supportsLoad ? '☑' : '☐'} Can be done with added weight
        </Text>
      </Pressable>
      {error ? (
        <Text
          testID="new-exercise-error"
          accessibilityRole="alert"
          style={{ color: theme.textPrimary }}
        >
          ⚠ {error}
        </Text>
      ) : null}
      <View style={styles.formActions}>
        <Pressable accessibilityRole="button" onPress={onCancel} style={styles.cancel}>
          <Text style={{ color: theme.textPrimary }}>Cancel</Text>
        </Pressable>
        <Pressable
          testID="new-exercise-save"
          accessibilityRole="button"
          onPress={submit}
          style={[styles.save, { backgroundColor: theme.series1 }]}
        >
          <Text style={styles.saveLabel}>Create exercise</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** With `onPick`, tapping an exercise chooses it. Without, it's the browsable library. */
export function ExerciseLibrary({ onPick }: { onPick?: (id: string) => void }) {
  const theme = useTheme();
  const { data } = useLiveQuery(
    getDb()
      .select()
      .from(exercises)
      .where(isNull(exercises.archivedAt))
      .orderBy(asc(exercises.name)),
  );
  const [search, setSearch] = useState('');
  const [pattern, setPattern] = useState<ExercisePattern | null>(null);
  const [creating, setCreating] = useState(false);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return data.filter(
      (exercise) =>
        (pattern === null || exercise.pattern === pattern) &&
        exercise.name.toLowerCase().includes(query),
    );
  }, [data, search, pattern]);

  const archive = (exercise: Exercise) =>
    confirmDestructive(
      `Remove ${exercise.name}?`,
      'It leaves the library, but your past workouts keep it.',
      'Remove',
      () => void archiveExercise(getDb(), exercise.id),
    );

  const header = (
    <View style={styles.header}>
      <TextInput
        testID="exercise-search"
        accessibilityLabel="Search exercises"
        value={search}
        onChangeText={setSearch}
        placeholder="Search exercises"
        placeholderTextColor={theme.textMuted}
        autoCorrect={false}
        style={[styles.input, { color: theme.textPrimary, borderColor: theme.axis }]}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.chipRow}>
          <Chip
            testID="filter-all"
            label="All"
            selected={pattern === null}
            onPress={() => setPattern(null)}
          />
          {PATTERNS.map((option) => (
            <Chip
              key={option.value}
              testID={`filter-${option.value}`}
              label={option.label}
              selected={pattern === option.value}
              onPress={() => setPattern(option.value)}
            />
          ))}
        </View>
      </ScrollView>
      {creating ? (
        <CreateExerciseForm
          initialName={search.trim()}
          onCancel={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            setSearch('');
            onPick?.(id);
          }}
        />
      ) : (
        <Pressable
          testID="create-exercise"
          accessibilityRole="button"
          onPress={() => setCreating(true)}
          style={styles.createLink}
        >
          <Text style={{ color: theme.series1 }}>+ Create a new exercise</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: theme.page }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
      data={filtered}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <Text style={{ color: theme.textSecondary }}>
          No exercises match. You can create a new one above.
        </Text>
      }
      renderItem={({ item }) => {
        const details = [
          item.trackingType === 'reps' ? 'Reps' : 'Timed hold',
          PATTERNS.find((p) => p.value === item.pattern)?.label,
          item.supportsLoad ? 'Can add weight' : null,
          item.isCustom ? 'Your exercise' : null,
        ]
          .filter(Boolean)
          .join(' · ');
        const body = (
          <View style={styles.rowText}>
            <Text style={{ color: theme.textPrimary }}>{item.name}</Text>
            <Text style={[styles.rowDetail, { color: theme.textSecondary }]}>{details}</Text>
          </View>
        );
        return (
          <View style={[styles.row, { borderBottomColor: theme.gridline }]}>
            {onPick ? (
              <Pressable
                testID={`pick-${item.id}`}
                accessibilityRole="button"
                onPress={() => onPick(item.id)}
                style={styles.rowPress}
              >
                {body}
              </Pressable>
            ) : (
              body
            )}
            {!onPick && item.isCustom ? (
              <Pressable
                testID={`archive-${item.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.name}`}
                onPress={() => archive(item)}
                style={styles.archive}
              >
                <Text style={{ color: theme.critical }}>Remove</Text>
              </Pressable>
            ) : null}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  header: { gap: 12, marginBottom: 8 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontSize: 16 },
  chipRow: { flexDirection: 'row', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createLink: { minHeight: 44, justifyContent: 'center' },
  form: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12, gap: 12 },
  formTitle: { fontSize: 17, fontWeight: '600' },
  checkbox: { minHeight: 44, justifyContent: 'center' },
  formActions: { flexDirection: 'row', gap: 8 },
  cancel: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  save: { flex: 2, minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  saveLabel: { color: '#ffffff', fontWeight: '600' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowPress: { flex: 1, minHeight: 56, justifyContent: 'center' },
  rowText: { flex: 1, gap: 2, paddingVertical: 6 },
  rowDetail: { fontSize: 13 },
  archive: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
});
