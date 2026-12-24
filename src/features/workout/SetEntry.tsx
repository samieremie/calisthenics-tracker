import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { WeightUnit } from '@/domain/units';
import {
  resolveSetInput,
  stepAmount,
  type LoggedSet,
  type SetValues,
  type TrackingType,
} from '@/domain/workout';
import { useTheme } from '@/theme/useTheme';

function elapsedSince(startMs: number): number {
  return Math.floor((Date.now() - startMs) / 1000);
}

/** Counts up live while running. Uses a start time, so it stays right if the screen locks. */
function HoldStopwatch({ onStop }: { onStop: (seconds: number) => void }) {
  const theme = useTheme();
  const [startMs, setStartMs] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (startMs === null) return;
    const timer = setInterval(() => setSeconds(elapsedSince(startMs)), 250);
    return () => clearInterval(timer);
  }, [startMs]);

  const running = startMs !== null;
  return (
    <Pressable
      testID="hold-stopwatch"
      accessibilityRole="button"
      accessibilityLabel={running ? `Stop hold at ${seconds} seconds` : 'Start hold'}
      onPress={() => {
        if (startMs === null) {
          setSeconds(0);
          setStartMs(Date.now());
        } else {
          onStop(elapsedSince(startMs));
          setStartMs(null);
        }
      }}
      style={[styles.stopwatch, { borderColor: theme.series1 }]}
    >
      <Text style={[styles.stopwatchLabel, { color: theme.textPrimary }]}>
        {running ? `■ Stop at ${seconds}s` : '▶ Start hold'}
      </Text>
    </Pressable>
  );
}

export function SetEntry({
  tracking,
  supportsLoad,
  unit,
  initial,
  existingLoadKg,
  submitLabel,
  onSubmit,
  onCancel,
  onDelete,
}: {
  tracking: TrackingType;
  supportsLoad: boolean;
  unit: WeightUnit;
  initial: SetValues;
  existingLoadKg?: number | null;
  submitLabel: string;
  onSubmit: (set: LoggedSet) => void | Promise<void>;
  onCancel?: () => void;
  onDelete?: () => void;
}) {
  const theme = useTheme();
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [showOptions, setShowOptions] = useState(
    initial.load !== '' || initial.assist !== '' || initial.isWarmup,
  );

  const update = (change: Partial<SetValues>) => {
    setValues((current) => ({ ...current, ...change }));
    setError(null);
  };

  const submit = async () => {
    const result = resolveSetInput(values, tracking, unit, existingLoadKg);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    await onSubmit(result.set);
  };

  const amountLabel = tracking === 'reps' ? 'reps' : 'sec';
  const step = tracking === 'reps' ? 1 : 5;
  const inputStyle = { color: theme.textPrimary, borderColor: theme.axis };
  const stepStyle = [styles.stepButton, { backgroundColor: theme.gridline }];
  const stepLabelStyle = [styles.stepLabel, { color: theme.textPrimary }];

  return (
    <View style={styles.container}>
      <View style={styles.amountRow}>
        <Pressable
          testID="amount-decrease"
          accessibilityRole="button"
          accessibilityLabel={`${step} fewer ${amountLabel}`}
          onPress={() => update({ amount: stepAmount(values.amount, -step) })}
          style={stepStyle}
        >
          <Text style={stepLabelStyle}>−</Text>
        </Pressable>
        <TextInput
          testID="amount-input"
          accessibilityLabel={tracking === 'reps' ? 'Reps' : 'Seconds held'}
          value={values.amount}
          onChangeText={(amount) => update({ amount })}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor={theme.textMuted}
          style={[styles.amountInput, inputStyle]}
        />
        <Pressable
          testID="amount-increase"
          accessibilityRole="button"
          accessibilityLabel={`${step} more ${amountLabel}`}
          onPress={() => update({ amount: stepAmount(values.amount, step) })}
          style={stepStyle}
        >
          <Text style={stepLabelStyle}>+</Text>
        </Pressable>
        <Text style={[styles.amountLabel, { color: theme.textSecondary }]}>{amountLabel}</Text>
        <Pressable
          testID="set-submit"
          accessibilityRole="button"
          accessibilityLabel={submitLabel}
          onPress={submit}
          style={[styles.submit, { backgroundColor: theme.series1 }]}
        >
          <Text style={styles.submitLabel}>{submitLabel}</Text>
        </Pressable>
      </View>

      {tracking === 'hold' ? (
        <HoldStopwatch onStop={(seconds) => update({ amount: String(seconds) })} />
      ) : null}

      {showOptions ? (
        <View style={styles.options}>
          {supportsLoad ? (
            <View style={styles.optionRow}>
              <Text style={[styles.optionLabel, { color: theme.textSecondary }]}>
                Added weight ({unit})
              </Text>
              <TextInput
                testID="load-input"
                accessibilityLabel={`Added weight in ${unit}`}
                value={values.load}
                onChangeText={(load) => update({ load })}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textMuted}
                style={[styles.optionInput, inputStyle]}
              />
            </View>
          ) : null}
          <View style={styles.optionRow}>
            <Text style={[styles.optionLabel, { color: theme.textSecondary }]}>Assistance</Text>
            <TextInput
              testID="assist-input"
              accessibilityLabel="Assistance, for example red band"
              value={values.assist}
              onChangeText={(assist) => update({ assist })}
              maxLength={40}
              placeholder="e.g. red band"
              placeholderTextColor={theme.textMuted}
              style={[styles.optionInput, inputStyle]}
            />
          </View>
          <Pressable
            testID="warmup-toggle"
            accessibilityRole="checkbox"
            accessibilityState={{ checked: values.isWarmup }}
            onPress={() => update({ isWarmup: !values.isWarmup })}
            style={styles.warmup}
          >
            <Text style={{ color: theme.textPrimary }}>
              {values.isWarmup ? '☑' : '☐'} Warm-up set (not counted in totals)
            </Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          testID="show-options"
          accessibilityRole="button"
          onPress={() => setShowOptions(true)}
          style={styles.link}
        >
          <Text style={{ color: theme.series1 }}>
            {supportsLoad ? 'Add weight, assistance or warm-up' : 'Add assistance or warm-up'}
          </Text>
        </Pressable>
      )}

      {error ? (
        <Text testID="set-error" accessibilityRole="alert" style={{ color: theme.textPrimary }}>
          ⚠ {error}
        </Text>
      ) : null}

      {onCancel || onDelete ? (
        <View style={styles.editActions}>
          {onCancel ? (
            <Pressable
              testID="set-cancel"
              accessibilityRole="button"
              onPress={onCancel}
              style={styles.link}
            >
              <Text style={{ color: theme.textPrimary }}>Cancel</Text>
            </Pressable>
          ) : null}
          {onDelete ? (
            <Pressable
              testID="set-delete"
              accessibilityRole="button"
              onPress={onDelete}
              style={styles.link}
            >
              <Text style={{ color: theme.critical }}>Delete set</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: { fontSize: 22, fontWeight: '600' },
  amountInput: {
    width: 60,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 8,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  amountLabel: { fontSize: 13 },
  submit: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  submitLabel: { color: '#ffffff', fontWeight: '600' },
  stopwatch: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopwatchLabel: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  options: { gap: 8 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionLabel: { flex: 1 },
  optionInput: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10 },
  warmup: { minHeight: 44, justifyContent: 'center' },
  link: { minHeight: 44, justifyContent: 'center' },
  editActions: { flexDirection: 'row', justifyContent: 'space-between' },
});
