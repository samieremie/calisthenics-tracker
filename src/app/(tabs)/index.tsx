import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { formatWeight } from '@/domain/units';
import { useSettings } from '@/features/settings/useSettings';
import { useToday } from '@/features/useToday';
import { useWeightEntries } from '@/features/weight/useWeightEntries';
import { useTheme } from '@/theme/useTheme';

export default function TodayScreen() {
  const theme = useTheme();
  const today = useToday();
  const { weightUnit } = useSettings();
  const entries = useWeightEntries();
  const todayEntry = entries.find((entry) => entry.localDate === today);

  return (
    <ScrollView style={{ backgroundColor: theme.page }} contentContainerStyle={styles.content}>
      <Text style={{ color: theme.textSecondary }}>Workouts arrive in M2 and M3.</Text>
      <Link href="/weight" asChild>
        <Pressable
          testID="today-weight"
          accessibilityRole="link"
          style={StyleSheet.flatten([
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ])}
        >
          <Text style={[styles.title, { color: theme.textPrimary }]}>
            {todayEntry ? "Today's weight" : 'Log your weight'}
          </Text>
          <Text style={{ color: theme.textSecondary }}>
            {todayEntry ? formatWeight(todayEntry.weightKg, weightUnit) : 'Nothing logged today'}
          </Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 16, gap: 4 },
  title: { fontSize: 17, fontWeight: '600' },
});
