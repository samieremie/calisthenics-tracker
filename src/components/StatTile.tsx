import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/useTheme';

export function StatTile({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={[label, value, detail].filter(Boolean).join(', ')}
      style={[styles.tile, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <Text style={[styles.label, { color: theme.textSecondary }]}>{label}</Text>
      <Text style={[styles.value, { color: theme.textPrimary }]}>{value}</Text>
      {detail ? (
        <Text style={[styles.detail, { color: theme.textSecondary }]}>{detail}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 12,
    gap: 2,
  },
  label: { fontSize: 13 },
  value: { fontSize: 22, fontWeight: '600' },
  detail: { fontSize: 13 },
});
