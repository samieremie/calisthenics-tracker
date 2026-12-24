import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '@/theme/useTheme';

export function Chip({
  label,
  selected,
  testID,
  onPress,
}: {
  label: string;
  selected: boolean;
  testID: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={StyleSheet.flatten([
        styles.chip,
        { borderColor: theme.axis },
        selected && { backgroundColor: theme.series1, borderColor: theme.series1 },
      ])}
    >
      <Text style={{ color: selected ? '#ffffff' : theme.textPrimary }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
