import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/useTheme';

export function PlaceholderScreen({ title, milestone }: { title: string; milestone: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: theme.page }]}>
      <Text style={[styles.title, { color: theme.textPrimary }]}>{title}</Text>
      <Text style={{ color: theme.textSecondary }}>Coming in {milestone}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  title: { fontSize: 22, fontWeight: '600' },
});
