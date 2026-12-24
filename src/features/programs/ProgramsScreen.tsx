import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { getDb } from '@/db/client';
import { createProgram } from '@/db/repositories/programs';
import { useTheme } from '@/theme/useTheme';
import { useActiveEnrollment, usePrograms } from './useProgramData';

export function ProgramsScreen() {
  const theme = useTheme();
  const programs = usePrograms();
  const enrollment = useActiveEnrollment();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [weeks, setWeeks] = useState('4');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const result = await createProgram(getDb(), { name, weeks: Number(weeks) });
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setCreating(false);
    setName('');
    setWeeks('4');
    setError(null);
    router.push({ pathname: '/programs/[id]/edit', params: { id: result.id } });
  };

  const inputStyle = [styles.input, { color: theme.textPrimary, borderColor: theme.axis }];

  return (
    <ScrollView
      style={{ backgroundColor: theme.page }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      {creating ? (
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>New program</Text>
          <TextInput
            testID="new-program-name"
            accessibilityLabel="Program name"
            value={name}
            onChangeText={(value) => {
              setName(value);
              setError(null);
            }}
            maxLength={60}
            placeholder="Name, like Push Pull Legs"
            placeholderTextColor={theme.textMuted}
            style={inputStyle}
          />
          <Text style={{ color: theme.textSecondary }}>Number of weeks</Text>
          <TextInput
            testID="new-program-weeks"
            accessibilityLabel="Number of weeks"
            value={weeks}
            onChangeText={(value) => {
              setWeeks(value);
              setError(null);
            }}
            keyboardType="number-pad"
            style={inputStyle}
          />
          {error ? (
            <Text
              testID="new-program-error"
              accessibilityRole="alert"
              style={{ color: theme.textPrimary }}
            >
              ⚠ {error}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setCreating(false)}
              style={styles.cancel}
            >
              <Text style={{ color: theme.textPrimary }}>Cancel</Text>
            </Pressable>
            <Pressable
              testID="new-program-save"
              accessibilityRole="button"
              onPress={submit}
              style={[styles.save, { backgroundColor: theme.series1 }]}
            >
              <Text style={styles.saveLabel}>Create program</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable
          testID="new-program"
          accessibilityRole="button"
          onPress={() => setCreating(true)}
          style={[styles.newProgram, { backgroundColor: theme.series1 }]}
        >
          <Text style={styles.saveLabel}>+ New program</Text>
        </Pressable>
      )}

      {programs.length === 0 && !creating ? (
        <Text style={{ color: theme.textSecondary }}>
          A program is a multi-week plan of workouts. Build your first one, and the next workout
          will appear on Today.
        </Text>
      ) : null}

      {programs.map((program) => {
        const isActive = enrollment?.programId === program.id;
        return (
          <Pressable
            key={program.id}
            testID={`program-${program.id}`}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/programs/[id]', params: { id: program.id } })}
            style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Text style={[styles.title, { color: theme.textPrimary }]}>{program.name}</Text>
            <Text style={{ color: theme.textSecondary }}>
              {isActive ? '● Currently running' : 'Not running'}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 16, gap: 8 },
  title: { fontSize: 17, fontWeight: '600' },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontSize: 16 },
  actions: { flexDirection: 'row', gap: 8 },
  cancel: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  save: { flex: 2, minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  saveLabel: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  newProgram: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
