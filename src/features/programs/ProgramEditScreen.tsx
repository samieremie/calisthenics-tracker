import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Chip } from '@/components/Chip';
import { confirmDestructive } from '@/components/confirm';
import { getDb } from '@/db/client';
import type { Exercise } from '@/db/repositories/exercises';
import {
  addDay,
  addWeek,
  copyWeek,
  moveDay,
  moveItem,
  removeDay,
  removeItem,
  removeWeek,
  renameDay,
  renameProgram,
  setWeekDeload,
  updateItem,
  type ProgramDayItem,
} from '@/db/repositories/programs';
import {
  formatRest,
  formatTargets,
  resolveTargetValues,
  targetsToValues,
  type TargetValues,
} from '@/domain/programs';
import type { WeightUnit } from '@/domain/units';
import { useTheme } from '@/theme/useTheme';
import { useSettings } from '../settings/useSettings';
import { useExerciseMap } from '../workout/useWorkoutData';
import { useProgramTree, type DayTree, type WeekTree } from './useProgramData';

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

function ItemEditor({
  item,
  exercise,
  unit,
  onClose,
}: {
  item: ProgramDayItem;
  exercise: Exercise;
  unit: WeightUnit;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [values, setValues] = useState<TargetValues>(() => targetsToValues(item, unit));
  const [error, setError] = useState<string | null>(null);

  const set = (change: Partial<TargetValues>) => {
    setValues({ ...values, ...change });
    setError(null);
  };

  const save = async () => {
    const result = resolveTargetValues(values, exercise.trackingType, unit, item.targetLoadKg);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    await updateItem(getDb(), item.id, result.targets);
    onClose();
  };

  const inputStyle = [styles.smallInput, { color: theme.textPrimary, borderColor: theme.axis }];
  const labelStyle = [styles.fieldLabel, { color: theme.textSecondary }];
  const noun = exercise.trackingType === 'reps' ? 'reps' : 'seconds';

  return (
    <View testID="item-editor" style={[styles.editor, { borderColor: theme.axis }]}>
      <View style={styles.fieldRow}>
        <View style={styles.field}>
          <Text style={labelStyle}>Sets</Text>
          <TextInput
            testID="item-sets"
            accessibilityLabel="Sets"
            keyboardType="number-pad"
            value={values.sets}
            onChangeText={(sets) => set({ sets })}
            style={inputStyle}
          />
        </View>
        <View style={styles.field}>
          <Text style={labelStyle}>Lowest {noun}</Text>
          <TextInput
            testID="item-min"
            accessibilityLabel={`Lowest ${noun}`}
            keyboardType="number-pad"
            value={values.min}
            onChangeText={(min) => set({ min })}
            style={inputStyle}
          />
        </View>
        <View style={styles.field}>
          <Text style={labelStyle}>Highest {noun}</Text>
          <TextInput
            testID="item-max"
            accessibilityLabel={`Highest ${noun}`}
            keyboardType="number-pad"
            value={values.max}
            onChangeText={(max) => set({ max })}
            style={inputStyle}
          />
        </View>
      </View>
      <View style={styles.fieldRow}>
        {exercise.supportsLoad ? (
          <View style={styles.field}>
            <Text style={labelStyle}>Added weight ({unit})</Text>
            <TextInput
              testID="item-load"
              accessibilityLabel={`Added weight in ${unit}`}
              keyboardType="decimal-pad"
              value={values.load}
              onChangeText={(load) => set({ load })}
              placeholder="None"
              placeholderTextColor={theme.textMuted}
              style={inputStyle}
            />
          </View>
        ) : null}
        <View style={styles.field}>
          <Text style={labelStyle}>Rest (seconds)</Text>
          <TextInput
            testID="item-rest"
            accessibilityLabel="Rest in seconds. Blank uses your default"
            keyboardType="number-pad"
            value={values.rest}
            onChangeText={(rest) => set({ rest })}
            placeholder="Default"
            placeholderTextColor={theme.textMuted}
            style={inputStyle}
          />
        </View>
      </View>
      <TextInput
        testID="item-notes"
        accessibilityLabel="Notes, optional"
        value={values.notes}
        onChangeText={(notes) => set({ notes })}
        maxLength={200}
        placeholder="Notes (optional)"
        placeholderTextColor={theme.textMuted}
        style={inputStyle}
      />
      {error ? (
        <Text testID="item-error" accessibilityRole="alert" style={{ color: theme.textPrimary }}>
          ⚠ {error}
        </Text>
      ) : null}
      <View style={styles.editorActions}>
        <Pressable
          testID="item-cancel"
          accessibilityRole="button"
          onPress={onClose}
          style={styles.flexButton}
        >
          <Text style={{ color: theme.textPrimary }}>Cancel</Text>
        </Pressable>
        <Pressable
          testID="item-save"
          accessibilityRole="button"
          onPress={save}
          style={[styles.flexButton, styles.solidButton, { backgroundColor: theme.series1 }]}
        >
          <Text style={styles.solidLabel}>Save</Text>
        </Pressable>
      </View>
    </View>
  );
}

function DayCard({
  tree,
  isFirst,
  isLast,
  unit,
  exerciseMap,
}: {
  tree: DayTree;
  isFirst: boolean;
  isLast: boolean;
  unit: WeightUnit;
  exerciseMap: Map<string, Exercise>;
}) {
  const theme = useTheme();
  const db = getDb();
  const { day, items } = tree;
  const [title, setTitle] = useState(day.title);
  const [editingItem, setEditingItem] = useState<string | null>(null);

  return (
    <View
      testID="day-card"
      style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <TextInput
        testID="day-title"
        accessibilityLabel="Workout name"
        value={title}
        onChangeText={(value) => {
          setTitle(value);
          void renameDay(db, day.id, value);
        }}
        maxLength={40}
        placeholder="Workout name"
        placeholderTextColor={theme.textMuted}
        style={[styles.dayTitle, { color: theme.textPrimary, borderColor: theme.gridline }]}
      />
      <View style={styles.tools}>
        <IconButton
          testID="day-up"
          icon="arrow-up"
          label={`Move ${day.title} up`}
          disabled={isFirst}
          onPress={() => void moveDay(db, day.id, 'up')}
        />
        <IconButton
          testID="day-down"
          icon="arrow-down"
          label={`Move ${day.title} down`}
          disabled={isLast}
          onPress={() => void moveDay(db, day.id, 'down')}
        />
        <IconButton
          testID="day-remove"
          icon="trash-outline"
          label={`Remove ${day.title}`}
          onPress={() =>
            confirmDestructive(
              `Remove ${day.title}?`,
              'Past workouts are kept, with what you logged.',
              'Remove',
              () => void removeDay(db, day.id),
            )
          }
        />
      </View>

      {items.map((item, index) => {
        const exercise = exerciseMap.get(item.exerciseId);
        if (!exercise) return null;
        if (editingItem === item.id) {
          return (
            <View key={item.id} style={styles.itemBlock}>
              <Text style={[styles.itemName, { color: theme.textPrimary }]}>{exercise.name}</Text>
              <ItemEditor
                item={item}
                exercise={exercise}
                unit={unit}
                onClose={() => setEditingItem(null)}
              />
            </View>
          );
        }
        return (
          <View key={item.id} style={[styles.itemRow, { borderBottomColor: theme.gridline }]}>
            <Pressable
              testID={`item-${item.exerciseId}`}
              accessibilityRole="button"
              accessibilityHint="Edits the targets"
              onPress={() => setEditingItem(item.id)}
              style={styles.itemMain}
            >
              <Text style={[styles.itemName, { color: theme.textPrimary }]}>{exercise.name}</Text>
              <Text style={{ color: theme.textSecondary }}>
                {formatTargets(item, exercise.trackingType, unit)} · {formatRest(item.restSeconds)}
              </Text>
            </Pressable>
            <IconButton
              testID="item-up"
              icon="arrow-up"
              label={`Move ${exercise.name} up`}
              disabled={index === 0}
              onPress={() => void moveItem(db, item.id, 'up')}
            />
            <IconButton
              testID="item-remove"
              icon="close"
              label={`Remove ${exercise.name}`}
              onPress={() => void removeItem(db, item.id)}
            />
          </View>
        );
      })}

      <Pressable
        testID="day-add-exercise"
        accessibilityRole="button"
        onPress={() =>
          router.push({ pathname: '/programs/add-exercise', params: { dayId: day.id } })
        }
        style={styles.link}
      >
        <Text style={{ color: theme.series1 }}>+ Add exercise</Text>
      </Pressable>
    </View>
  );
}

function CopyWeekPanel({
  source,
  tree,
  onClose,
}: {
  source: WeekTree;
  tree: WeekTree[];
  onClose: () => void;
}) {
  const theme = useTheme();
  const others = tree.filter(({ week }) => week.id !== source.week.id);
  const [selected, setSelected] = useState<string[]>(others.map(({ week }) => week.id));

  const copy = () =>
    confirmDestructive(
      `Copy week ${source.week.weekNumber}?`,
      `This replaces the workouts in ${selected.length} ${selected.length === 1 ? 'week' : 'weeks'}.`,
      'Copy',
      () => {
        void copyWeek(getDb(), source.week.id, selected).then(onClose);
      },
    );

  return (
    <View
      testID="copy-panel"
      style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <Text style={[styles.itemName, { color: theme.textPrimary }]}>
        Copy week {source.week.weekNumber} to
      </Text>
      <View style={styles.chips}>
        {others.map(({ week }) => (
          <Chip
            key={week.id}
            testID={`copy-week-${week.weekNumber}`}
            label={`Week ${week.weekNumber}`}
            selected={selected.includes(week.id)}
            onPress={() =>
              setSelected(
                selected.includes(week.id)
                  ? selected.filter((id) => id !== week.id)
                  : [...selected, week.id],
              )
            }
          />
        ))}
      </View>
      <View style={styles.editorActions}>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.flexButton}>
          <Text style={{ color: theme.textPrimary }}>Cancel</Text>
        </Pressable>
        <Pressable
          testID="copy-confirm"
          accessibilityRole="button"
          accessibilityState={{ disabled: selected.length === 0 }}
          disabled={selected.length === 0}
          onPress={copy}
          style={[
            styles.flexButton,
            styles.solidButton,
            { backgroundColor: selected.length === 0 ? theme.axis : theme.series1 },
          ]}
        >
          <Text style={styles.solidLabel}>Copy</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function ProgramEditScreen({ programId }: { programId: string }) {
  const theme = useTheme();
  const db = getDb();
  const { weightUnit: unit } = useSettings();
  const exerciseMap = useExerciseMap();
  const { program, loaded, tree } = useProgramTree(programId);
  const [selectedWeekId, setSelectedWeekId] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const [name, setName] = useState<string | null>(null);

  if (!loaded) return <View style={[styles.fill, { backgroundColor: theme.page }]} />;
  if (!program) return <Redirect href="/programs" />;
  if (program.source === 'starter') {
    return <Redirect href={{ pathname: '/programs/[id]', params: { id: programId } }} />;
  }

  const current = tree.find(({ week }) => week.id === selectedWeekId) ?? tree[0];

  return (
    <ScrollView
      style={{ backgroundColor: theme.page }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
    >
      <TextInput
        testID="program-name"
        accessibilityLabel="Program name"
        value={name ?? program.name}
        onChangeText={(value) => {
          setName(value);
          void renameProgram(db, programId, value);
        }}
        maxLength={60}
        style={[styles.programName, { color: theme.textPrimary, borderColor: theme.gridline }]}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.weekChips}>
          {tree.map(({ week }) => (
            <Chip
              key={week.id}
              testID={`week-${week.weekNumber}`}
              label={`Week ${week.weekNumber}`}
              selected={week.id === current?.week.id}
              onPress={() => {
                setSelectedWeekId(week.id);
                setCopying(false);
              }}
            />
          ))}
          <Chip
            testID="add-week"
            label="+ Week"
            selected={false}
            onPress={async () => setSelectedWeekId(await addWeek(db, programId))}
          />
        </View>
      </ScrollView>

      {current ? (
        <>
          <View style={styles.switchRow}>
            <Text style={[styles.switchLabel, { color: theme.textPrimary }]}>
              Deload week (half the sets)
            </Text>
            <Switch
              testID="deload-toggle"
              accessibilityLabel="Deload week"
              value={current.week.isDeload}
              onValueChange={(value) => void setWeekDeload(db, current.week.id, value)}
            />
          </View>

          {current.days.length === 0 ? (
            <Text style={{ color: theme.textSecondary }}>
              No workouts in week {current.week.weekNumber} yet. Add one below, then copy the week
              to the others to save time.
            </Text>
          ) : null}

          {current.days.map((dayTree, index) => (
            <DayCard
              key={dayTree.day.id}
              tree={dayTree}
              isFirst={index === 0}
              isLast={index === current.days.length - 1}
              unit={unit}
              exerciseMap={exerciseMap}
            />
          ))}

          <Pressable
            testID="add-day"
            accessibilityRole="button"
            onPress={() => void addDay(db, current.week.id, `Workout ${current.days.length + 1}`)}
            style={[styles.outline, { borderColor: theme.series1 }]}
          >
            <Text style={[styles.outlineLabel, { color: theme.textPrimary }]}>+ Add workout</Text>
          </Pressable>

          {tree.length > 1 && copying ? (
            <CopyWeekPanel source={current} tree={tree} onClose={() => setCopying(false)} />
          ) : null}
          {tree.length > 1 && !copying ? (
            <Pressable
              testID="open-copy"
              accessibilityRole="button"
              onPress={() => setCopying(true)}
              style={[styles.outline, { borderColor: theme.axis }]}
            >
              <Text style={[styles.outlineLabel, { color: theme.textPrimary }]}>
                Copy this week to others
              </Text>
            </Pressable>
          ) : null}
          {tree.length > 1 ? (
            <Pressable
              testID="remove-week"
              accessibilityRole="button"
              onPress={() =>
                confirmDestructive(
                  `Remove week ${current.week.weekNumber}?`,
                  'Later weeks are renumbered. Past workouts are kept.',
                  'Remove',
                  () => {
                    setSelectedWeekId(null);
                    void removeWeek(db, current.week.id);
                  },
                )
              }
              style={styles.remove}
            >
              <Text style={{ color: theme.critical }}>Remove this week</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  programName: { minHeight: 44, fontSize: 20, fontWeight: '600', borderBottomWidth: 1 },
  weekChips: { flexDirection: 'row', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 44,
  },
  switchLabel: { flex: 1 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12, gap: 8 },
  dayTitle: { minHeight: 44, fontSize: 17, fontWeight: '600', borderBottomWidth: 1 },
  tools: { flexDirection: 'row', marginLeft: -12 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  itemBlock: { gap: 6 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemMain: { flex: 1, minHeight: 44, justifyContent: 'center', gap: 1 },
  itemName: { fontWeight: '600' },
  editor: { borderWidth: 1, borderRadius: 8, padding: 8, gap: 8 },
  fieldRow: { flexDirection: 'row', gap: 8 },
  field: { flex: 1, gap: 4 },
  fieldLabel: { fontSize: 12 },
  smallInput: { minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10 },
  editorActions: { flexDirection: 'row', gap: 8 },
  flexButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  solidButton: { borderRadius: 8 },
  solidLabel: { color: '#ffffff', fontWeight: '600' },
  link: { minHeight: 44, justifyContent: 'center' },
  outline: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineLabel: { fontWeight: '600' },
  remove: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
