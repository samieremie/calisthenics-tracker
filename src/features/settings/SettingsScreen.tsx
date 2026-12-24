import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SegmentedControl } from '@/components/SegmentedControl';
import { getDb } from '@/db/client';
import { deleteSetting, setSetting } from '@/db/repositories/settings';
import { SETTING_KEYS } from '@/domain/settings';
import { formatWeightValue, resolveWeightInput, type WeightUnit } from '@/domain/units';
import type { WeekStart } from '@/domain/weightTrend';
import { DiagnosticsCard } from '@/features/diagnostics/DiagnosticsCard';
import { useTheme } from '@/theme/useTheme';
import { useSettings } from './useSettings';

const UNITS: { value: WeightUnit; label: string }[] = [
  { value: 'kg', label: 'Kilograms (kg)' },
  { value: 'lb', label: 'Pounds (lb)' },
];
const WEEK_STARTS: { value: WeekStart; label: string }[] = [
  { value: 'monday', label: 'Monday' },
  { value: 'sunday', label: 'Sunday' },
];

export function SettingsScreen() {
  const theme = useTheme();
  const { weightUnit: unit, goalWeightKg: goalKg, weekStart } = useSettings();
  const initialGoalText = goalKg === null ? '' : formatWeightValue(goalKg, unit);
  const [goalText, setGoalText] = useState(initialGoalText);
  const [goalError, setGoalError] = useState<string | null>(null);
  const [goalSaved, setGoalSaved] = useState(false);

  const goalSource = `${goalKg}|${unit}`;
  const [shownGoalSource, setShownGoalSource] = useState(goalSource);
  if (goalSource !== shownGoalSource) {
    setShownGoalSource(goalSource);
    setGoalText(initialGoalText);
    setGoalError(null);
  }

  const saveGoal = async () => {
    const result = resolveWeightInput(goalText, unit, goalKg ?? undefined);
    if (!result.ok) {
      setGoalError(result.message);
      setGoalSaved(false);
      return;
    }
    await setSetting(getDb(), SETTING_KEYS.goalWeightKg, String(result.weightKg));
    setGoalError(null);
    setGoalSaved(true);
  };

  const clearGoal = async () => {
    await deleteSetting(getDb(), SETTING_KEYS.goalWeightKg);
    setGoalSaved(false);
  };

  const labelStyle = [styles.label, { color: theme.textPrimary }];

  return (
    <ScrollView
      style={{ backgroundColor: theme.page }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View style={styles.section}>
        <Text style={labelStyle}>Weight unit</Text>
        <SegmentedControl
          options={UNITS}
          value={unit}
          accessibilityLabel="Weight unit"
          onChange={(value) => void setSetting(getDb(), SETTING_KEYS.weightUnit, value)}
        />
        <Text style={[styles.hint, { color: theme.textSecondary }]}>
          Changes how weights are shown. Your saved entries stay the same.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={labelStyle}>Week starts on</Text>
        <SegmentedControl
          options={WEEK_STARTS}
          value={weekStart}
          accessibilityLabel="Week starts on"
          onChange={(value) => void setSetting(getDb(), SETTING_KEYS.weekStart, value)}
        />
      </View>

      <View style={styles.section}>
        <Text style={labelStyle}>Goal weight</Text>
        <View style={styles.goalRow}>
          <TextInput
            testID="goal-input"
            accessibilityLabel={`Goal weight in ${unit}`}
            value={goalText}
            onChangeText={(value) => {
              setGoalText(value);
              setGoalError(null);
              setGoalSaved(false);
            }}
            onSubmitEditing={saveGoal}
            keyboardType="decimal-pad"
            returnKeyType="done"
            placeholder="0.0"
            placeholderTextColor={theme.textMuted}
            style={[styles.goalInput, { color: theme.textPrimary, borderColor: theme.axis }]}
          />
          <Text style={{ color: theme.textSecondary }}>{unit}</Text>
          <Pressable
            testID="goal-save"
            accessibilityRole="button"
            onPress={saveGoal}
            style={[styles.goalSave, { backgroundColor: theme.series1 }]}
          >
            <Text style={styles.goalSaveLabel}>Save</Text>
          </Pressable>
        </View>
        {goalError ? (
          <Text accessibilityRole="alert" style={{ color: theme.textPrimary }}>
            ⚠ {goalError}
          </Text>
        ) : null}
        {goalSaved ? <Text style={{ color: theme.textSecondary }}>✓ Saved</Text> : null}
        {goalKg !== null ? (
          <Pressable
            testID="goal-clear"
            accessibilityRole="button"
            onPress={clearGoal}
            style={styles.goalClear}
          >
            <Text style={{ color: theme.series1 }}>Remove goal</Text>
          </Pressable>
        ) : null}
      </View>

      <Pressable
        testID="open-exercises"
        accessibilityRole="button"
        onPress={() => router.push('/exercises')}
        style={[styles.libraryRow, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <Text style={labelStyle}>Exercise library</Text>
        <Text style={{ color: theme.textSecondary }}>›</Text>
      </Pressable>

      <DiagnosticsCard />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 24, paddingBottom: 32 },
  section: { gap: 8 },
  label: { fontSize: 15, fontWeight: '600' },
  hint: { fontSize: 13 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goalInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  goalSave: {
    minHeight: 44,
    minWidth: 72,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalSaveLabel: { color: '#ffffff', fontWeight: '600' },
  libraryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
  },
  goalClear: { minHeight: 44, justifyContent: 'center' },
});
