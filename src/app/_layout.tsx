import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { openDb, type AppDb } from '@/db/client';
import { useTheme } from '@/theme/useTheme';
import migrations from '../../drizzle/migrations';

export default function RootLayout() {
  const [db, setDb] = useState<AppDb | null>(null);
  const [openError, setOpenError] = useState<Error | null>(null);

  useEffect(() => {
    openDb().then(setDb, setOpenError);
  }, []);

  if (openError) return <StartupError title="Couldn't open the database" error={openError} />;
  if (!db) return <BlankScreen />;
  return <MigratedApp db={db} />;
}

/** Migrations finish before any screen renders. A failure never touches existing data. */
function MigratedApp({ db }: { db: AppDb }) {
  const theme = useTheme();
  const { success, error } = useMigrations(db, migrations);

  if (error) return <StartupError title="Database update failed" error={error} />;
  if (!success) return <BlankScreen />;

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShown: false,
          headerStyle: { backgroundColor: theme.surface },
          headerTintColor: theme.textPrimary,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.page },
        }}
      >
        <Stack.Screen name="settings" options={{ headerShown: true, title: 'Settings' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}

function BlankScreen() {
  const theme = useTheme();
  return <View style={[styles.center, { backgroundColor: theme.page }]} />;
}

function StartupError({ title, error }: { title: string; error: Error }) {
  const theme = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: theme.page }]}>
      <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
      <Text style={{ color: theme.textSecondary }}>Your data has not been changed.</Text>
      <Text selectable style={{ color: theme.textMuted }}>
        {error.message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  title: { fontSize: 20, fontWeight: '600' },
});
