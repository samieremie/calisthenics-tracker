import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { confirmDestructive } from '@/components/confirm';
import { getDb } from '@/db/client';
import type { Exercise } from '@/db/repositories/exercises';
import {
  deleteSet,
  logSet,
  moveSessionExercise,
  removeSessionExercise,
  updateSet,
  type SessionExercise,
  type SessionSet,
} from '@/db/repositories/sessions';
import { formatTargets } from '@/domain/programs';
import type { WeightUnit } from '@/domain/units';
import {
  defaultSetValues,
  formatLastTime,
  formatSet,
  labelSets,
  setValuesFromLogged,
} from '@/domain/workout';
import { useTheme } from '@/theme/useTheme';
import { SetEntry } from './SetEntry';
import { useLastPerformance } from './useWorkoutData';

function IconButton({
  icon,
  label,
  testID,
  disabled,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  testID: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.iconButton}
    >
      <Ionicons name={icon} size={20} color={disabled ? theme.gridline : theme.textSecondary} />
    </Pressable>
  );
}

export function ExerciseCard({
  entry,
  exercise,
  sets,
  sessionId,
  unit,
  isFirst,
  isLast,
  onSetLogged,
}: {
  entry: SessionExercise;
  exercise: Exercise;
  sets: readonly SessionSet[];
  sessionId: string;
  unit: WeightUnit;
  isFirst: boolean;
  isLast: boolean;
  onSetLogged: (restSeconds: number | null) => void;
}) {
  const theme = useTheme();
  const db = getDb();
  const last = useLastPerformance(exercise.id, sessionId);
  const [editingId, setEditingId] = useState<string | null>(null);

  const lastTime = formatLastTime(last.sets, unit);
  const tracking = exercise.trackingType;
  const labels = labelSets(sets);

  const remove = () => {
    if (sets.length === 0) {
      void removeSessionExercise(db, entry.id);
      return;
    }
    confirmDestructive(
      `Remove ${exercise.name}?`,
      `This also deletes its ${sets.length} logged ${sets.length === 1 ? 'set' : 'sets'}.`,
      'Remove',
      () => void removeSessionExercise(db, entry.id),
    );
  };

  return (
    <View
      testID={`card-${exercise.id}`}
      style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>{exercise.name}</Text>
      </View>
      <View style={styles.toolRow}>
        <IconButton
          testID="move-up"
          icon="arrow-up"
          label={`Move ${exercise.name} up`}
          disabled={isFirst}
          onPress={() => void moveSessionExercise(db, entry.id, 'up')}
        />
        <IconButton
          testID="move-down"
          icon="arrow-down"
          label={`Move ${exercise.name} down`}
          disabled={isLast}
          onPress={() => void moveSessionExercise(db, entry.id, 'down')}
        />
        {sets.length === 0 ? (
          <IconButton
            testID="swap-exercise"
            icon="swap-horizontal"
            label={`Swap ${exercise.name} for another exercise`}
            onPress={() =>
              router.push({
                pathname: '/workout/add-exercise',
                params: { sessionId, replace: entry.id },
              })
            }
          />
        ) : null}
        <IconButton
          testID="remove-exercise"
          icon="trash-outline"
          label={`Remove ${exercise.name}`}
          onPress={remove}
        />
      </View>

      {entry.targetSets !== null && entry.targetMin !== null && entry.targetMax !== null ? (
        <Text testID="target-line" style={{ color: theme.textPrimary }}>
          Target:{' '}
          {formatTargets(
            {
              targetSets: entry.targetSets,
              targetMin: entry.targetMin,
              targetMax: entry.targetMax,
              targetLoadKg: entry.targetLoadKg,
            },
            tracking,
            unit,
          )}
          {' · '}
          {sets.filter((set) => !set.isWarmup).length} of {entry.targetSets} sets done
        </Text>
      ) : null}
      {entry.notes ? <Text style={{ color: theme.textSecondary }}>{entry.notes}</Text> : null}

      {lastTime ? (
        <Text testID="last-time" style={{ color: theme.textSecondary }}>
          Last time: {lastTime}
        </Text>
      ) : null}

      {sets.map((set, index) => {
        const label = labels[index];
        if (set.id === editingId) {
          return (
            <View
              key={set.id}
              style={[styles.editing, { borderColor: theme.axis }]}
              testID="set-editor"
            >
              <Text style={{ color: theme.textSecondary }}>Editing set {label}</Text>
              <SetEntry
                tracking={tracking}
                supportsLoad={exercise.supportsLoad}
                unit={unit}
                initial={setValuesFromLogged(set, unit)}
                existingLoadKg={set.loadKg}
                submitLabel="Save set"
                onSubmit={async (updated) => {
                  await updateSet(db, set.id, updated);
                  setEditingId(null);
                }}
                onCancel={() => setEditingId(null)}
                onDelete={() =>
                  confirmDestructive('Delete this set?', formatSet(set, unit), 'Delete', () => {
                    setEditingId(null);
                    void deleteSet(db, set.id);
                  })
                }
              />
            </View>
          );
        }
        return (
          <Pressable
            key={set.id}
            testID="logged-set"
            accessibilityRole="button"
            accessibilityLabel={`Set ${label}, ${formatSet(set, unit)}. Edit`}
            onPress={() => setEditingId(set.id)}
            style={[styles.setRow, { borderBottomColor: theme.gridline }]}
          >
            <Text style={[styles.setNumber, { color: theme.textSecondary }]}>{label}</Text>
            <Text style={[styles.setText, { color: theme.textPrimary }]}>
              {formatSet(set, unit)}
            </Text>
            <Text style={{ color: theme.textSecondary }}>✓</Text>
          </Pressable>
        );
      })}

      {/* Waits for last time's numbers, and starts fresh after each set with new suggestions. */}
      {last.loaded ? (
        <SetEntry
          key={`${sets.length}|${unit}`}
          tracking={tracking}
          supportsLoad={exercise.supportsLoad}
          unit={unit}
          initial={defaultSetValues(sets, last.sets, unit, {
            min: entry.targetMin,
            loadKg: entry.targetLoadKg,
          })}
          submitLabel="Log set"
          onSubmit={async (set) => {
            await logSet(db, entry.id, set);
            onSetLogged(entry.restSeconds);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12, gap: 8 },
  titleRow: { flexDirection: 'row' },
  title: { flex: 1, fontSize: 17, fontWeight: '600' },
  toolRow: { flexDirection: 'row', marginLeft: -12 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  setNumber: { width: 20, fontVariant: ['tabular-nums'] },
  setText: { flex: 1 },
  editing: { borderWidth: 1, borderRadius: 8, padding: 8, gap: 8 },
});
