import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/useTheme';
import { restTimerStore } from './instance';
import { useAlertPermission } from './useAlertPermission';

export function RestAlertsRow() {
  const theme = useTheme();
  const { permission, request } = useAlertPermission();
  if (permission === null || permission === 'unsupported') return null;

  const status =
    permission === 'granted'
      ? 'On: you get an alert when rest ends, even with your phone locked.'
      : 'Off: the timer only works while the app is open.';

  return (
    <View style={styles.row} testID="rest-alerts-row">
      <Text style={{ color: theme.textSecondary }}>Rest alerts. {status}</Text>
      {permission === 'undetermined' ? (
        <Pressable
          testID="rest-alerts-enable"
          accessibilityRole="button"
          onPress={async () => {
            if ((await request()) === 'granted') restTimerStore.getState().rescheduleAlert();
          }}
          style={styles.link}
        >
          <Text style={{ color: theme.series1 }}>Turn on alerts</Text>
        </Pressable>
      ) : null}
      {permission === 'denied' ? (
        <Pressable
          testID="rest-alerts-settings"
          accessibilityRole="button"
          onPress={() => void Linking.openSettings()}
          style={styles.link}
        >
          <Text style={{ color: theme.series1 }}>Open iPhone Settings</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 4 },
  link: { minHeight: 44, justifyContent: 'center' },
});
