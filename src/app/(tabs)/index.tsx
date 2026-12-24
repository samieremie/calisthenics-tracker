import { ScrollView, StyleSheet, Text } from 'react-native';
import { DiagnosticsCard } from '@/features/diagnostics/DiagnosticsCard';
import { useTheme } from '@/theme/useTheme';

export default function TodayScreen() {
  const theme = useTheme();
  return (
    <ScrollView style={{ backgroundColor: theme.page }} contentContainerStyle={styles.content}>
      <Text style={{ color: theme.textSecondary }}>Workouts arrive in M2 and M3.</Text>
      <DiagnosticsCard />
    </ScrollView>
  );
}

const styles = StyleSheet.create({ content: { padding: 16, gap: 16 } });
