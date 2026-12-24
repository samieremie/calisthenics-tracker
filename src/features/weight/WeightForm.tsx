import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { addDays, formatDate, type LocalDate } from '@/domain/dates';
import { formatWeightValue, resolveWeightInput, type WeightUnit } from '@/domain/units';
import { useTheme } from '@/theme/useTheme';

export type FormEntry = { weightKg: number; note: string | null };

export function WeightForm({
  date,
  today,
  unit,
  existing,
  onDateChange,
  onSave,
  onDelete,
}: {
  date: LocalDate;
  today: LocalDate;
  unit: WeightUnit;
  existing?: FormEntry;
  onDateChange: (date: LocalDate) => void;
  onSave: (entry: { weightKg: number; note: string }) => void | Promise<void>;
  onDelete: () => void;
}) {
  const theme = useTheme();
  const existingKg = existing?.weightKg;
  const existingNote = existing?.note ?? '';
  const initialText = existingKg !== undefined ? formatWeightValue(existingKg, unit) : '';

  const [text, setText] = useState(initialText);
  const [note, setNote] = useState(existingNote);
  const [error, setError] = useState<string | null>(null);
  const [savedDate, setSavedDate] = useState<LocalDate | null>(null);
  const saved = savedDate === date;

  // Show whatever is stored for the chosen date, in the current unit.
  const source = `${date}|${unit}|${existingKg}|${existingNote}`;
  const [shownSource, setShownSource] = useState(source);
  if (source !== shownSource) {
    setShownSource(source);
    setText(initialText);
    setNote(existingNote);
    setError(null);
  }

  const submit = async () => {
    const result = resolveWeightInput(text, unit, existingKg);
    if (!result.ok) {
      setError(result.message);
      setSavedDate(null);
      return;
    }
    setError(null);
    await onSave({ weightKg: result.weightKg, note });
    setSavedDate(date);
  };

  const isToday = date === today;
  const dateLabel = isToday ? `Today, ${formatDate(date, 'd MMM')}` : formatDate(date);

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.dateRow}>
        <Pressable
          testID="date-previous"
          accessibilityRole="button"
          accessibilityLabel="Previous day"
          onPress={() => onDateChange(addDays(date, -1))}
          style={styles.dateButton}
        >
          <Text style={[styles.dateArrow, { color: theme.textPrimary }]}>‹</Text>
        </Pressable>
        <Text testID="date-label" style={[styles.dateLabel, { color: theme.textPrimary }]}>
          {dateLabel}
        </Text>
        <Pressable
          testID="date-next"
          accessibilityRole="button"
          accessibilityLabel="Next day"
          accessibilityState={{ disabled: isToday }}
          disabled={isToday}
          onPress={() => onDateChange(addDays(date, 1))}
          style={styles.dateButton}
        >
          <Text style={[styles.dateArrow, { color: isToday ? theme.gridline : theme.textPrimary }]}>
            ›
          </Text>
        </Pressable>
      </View>

      <View style={styles.inputRow}>
        <TextInput
          testID="weight-input"
          accessibilityLabel={`Weight in ${unit}`}
          value={text}
          onChangeText={(value) => {
            setText(value);
            setSavedDate(null);
            setError(null);
          }}
          onSubmitEditing={submit}
          keyboardType="decimal-pad"
          returnKeyType="done"
          placeholder="0.0"
          placeholderTextColor={theme.textMuted}
          style={[styles.weightInput, { color: theme.textPrimary, borderColor: theme.axis }]}
        />
        <Text style={[styles.unit, { color: theme.textSecondary }]}>{unit}</Text>
      </View>

      <TextInput
        testID="note-input"
        accessibilityLabel="Note, optional"
        value={note}
        onChangeText={(value) => {
          setNote(value);
          setSavedDate(null);
        }}
        placeholder="Note (optional)"
        placeholderTextColor={theme.textMuted}
        maxLength={200}
        style={[styles.noteInput, { color: theme.textPrimary, borderColor: theme.gridline }]}
      />

      {error ? (
        <Text testID="weight-error" accessibilityRole="alert" style={{ color: theme.textPrimary }}>
          ⚠ {error}
        </Text>
      ) : null}
      {!error && existing && !saved ? (
        <Text style={{ color: theme.textSecondary }}>
          Already logged for this day. Saving replaces it.
        </Text>
      ) : null}
      {saved ? (
        <Text testID="weight-saved" style={{ color: theme.textSecondary }}>
          ✓ Saved
        </Text>
      ) : null}

      <Pressable
        testID="weight-save"
        accessibilityRole="button"
        onPress={submit}
        style={[styles.saveButton, { backgroundColor: theme.series1 }]}
      >
        <Text style={styles.saveLabel}>Save weight</Text>
      </Pressable>

      {existing ? (
        <Pressable
          testID="weight-delete"
          accessibilityRole="button"
          onPress={onDelete}
          style={styles.deleteButton}
        >
          <Text style={{ color: theme.critical }}>Delete this entry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 16, gap: 12 },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dateButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dateArrow: { fontSize: 28 },
  dateLabel: { fontSize: 16, fontWeight: '600' },
  inputRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  weightInput: {
    minWidth: 120,
    minHeight: 56,
    borderBottomWidth: 1,
    fontSize: 36,
    fontWeight: '600',
    textAlign: 'center',
  },
  unit: { fontSize: 18 },
  noteInput: { minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12 },
  saveButton: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  saveLabel: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  deleteButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
