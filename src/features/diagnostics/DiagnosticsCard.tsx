import { eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getDb } from '@/db/client';
import { incrementSetting } from '@/db/repositories/settings';
import { settings } from '@/db/schema';
import { useTheme } from '@/theme/useTheme';
import { runModuleChecks, type CheckResult } from './moduleChecks';

const LAUNCH_KEY = 'diagnostics_launch_count';

export function DiagnosticsCard() {
  const theme = useTheme();
  const db = getDb();
  const [results, setResults] = useState<CheckResult[] | null>(null);
  const { data } = useLiveQuery(db.select().from(settings).where(eq(settings.key, LAUNCH_KEY)));

  useEffect(() => {
    incrementSetting(db, LAUNCH_KEY).catch((error) => console.error(error));
    runModuleChecks().then(setResults);
  }, [db]);

  const failed = results?.filter((r) => !r.ok) ?? [];

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Text style={[styles.title, { color: theme.textPrimary }]}>Setup check</Text>
      <Text style={{ color: theme.textSecondary }}>
        Database opens recorded: {data[0]?.value ?? '...'}
      </Text>
      <Text style={[styles.hint, { color: theme.textMuted }]}>
        Reload the app: this number should go up, which shows the data was saved.
      </Text>
      {results === null ? (
        <Text style={{ color: theme.textSecondary }}>Checking native modules...</Text>
      ) : (
        <Text style={{ color: theme.textPrimary }}>
          {failed.length === 0 ? '✓' : '✗'} Native modules: {results.length - failed.length} of{' '}
          {results.length} working
        </Text>
      )}
      {failed.map((r) => (
        <Text key={r.name} style={{ color: theme.textPrimary }}>
          ✗ {r.name}: {r.detail}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 16, gap: 8 },
  title: { fontSize: 17, fontWeight: '600' },
  hint: { fontSize: 13 },
});
