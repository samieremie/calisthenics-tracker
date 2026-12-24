import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from 'zustand';
import { getDb } from '@/db/client';
import { setSetting } from '@/db/repositories/settings';
import { REST_ADJUST_S, remainingSeconds, restFraction } from '@/domain/restTimer';
import { SETTING_KEYS } from '@/domain/settings';
import { formatDuration } from '@/domain/workout';
import { useTheme } from '@/theme/useTheme';
import { restTimerStore } from './instance';
import { useAlertPermission } from './useAlertPermission';

function TimerButton({
  label,
  accessibilityLabel,
  testID,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  testID: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={[styles.button, { backgroundColor: theme.gridline }]}
    >
      <Text style={[styles.buttonLabel, { color: theme.textPrimary }]}>{label}</Text>
    </Pressable>
  );
}

function AlertNotice({ alertsAsked }: { alertsAsked: boolean }) {
  const theme = useTheme();
  const { permission, request } = useAlertPermission();

  const remember = () => void setSetting(getDb(), SETTING_KEYS.restAlertsAsked, 'true');

  if (permission === 'undetermined' && !alertsAsked) {
    return (
      <View testID="alert-prompt" style={styles.notice}>
        <Text style={[styles.noticeText, { color: theme.textSecondary }]}>
          Get an alert when rest ends, even with your phone locked?
        </Text>
        <View style={styles.noticeActions}>
          <Pressable
            testID="alert-not-now"
            accessibilityRole="button"
            onPress={remember}
            style={styles.noticeButton}
          >
            <Text style={{ color: theme.textSecondary }}>Not now</Text>
          </Pressable>
          <Pressable
            testID="alert-enable"
            accessibilityRole="button"
            onPress={async () => {
              remember();
              if ((await request()) === 'granted') restTimerStore.getState().rescheduleAlert();
            }}
            style={styles.noticeButton}
          >
            <Text style={{ color: theme.series1 }}>Turn on alerts</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (permission === 'denied') {
    return (
      <Pressable
        testID="alerts-off"
        accessibilityRole="button"
        accessibilityHint="Opens iPhone Settings"
        onPress={() => void Linking.openSettings()}
        style={styles.noticeButton}
      >
        <Text style={[styles.noticeText, { color: theme.textSecondary }]}>
          Alerts are off, so keep the app open to see the timer. Tap to change.
        </Text>
      </Pressable>
    );
  }

  return null;
}

export function RestTimerBar({ alertsAsked }: { alertsAsked: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const timer = useStore(restTimerStore, (state) => state.timer);
  const finished = useStore(restTimerStore, (state) => state.finished);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!timer || finished) return;
    const update = () => {
      setNow(Date.now());
      restTimerStore.getState().tick();
    };
    update();
    const interval = setInterval(update, 250);
    return () => clearInterval(interval);
  }, [timer, finished]);

  if (!timer) return null;
  const { adjust, skip } = restTimerStore.getState();
  const remaining = remainingSeconds(timer, now);

  return (
    <View
      testID="rest-bar"
      style={[
        styles.bar,
        {
          backgroundColor: theme.surface,
          borderTopColor: theme.gridline,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      {finished ? (
        <View style={styles.row}>
          <Text testID="rest-finished" style={[styles.time, { color: theme.textPrimary }]}>
            Rest over
          </Text>
          <TimerButton
            testID="rest-dismiss"
            label="Dismiss"
            accessibilityLabel="Dismiss"
            onPress={skip}
          />
        </View>
      ) : (
        <>
          <View style={[styles.track, { backgroundColor: theme.gridline }]}>
            <View
              style={[
                styles.fill,
                {
                  backgroundColor: theme.series1,
                  width: `${restFraction(timer, now) * 100}%`,
                },
              ]}
            />
          </View>
          <View style={styles.row}>
            <Text
              testID="rest-remaining"
              accessibilityLabel={`Rest, ${remaining} seconds left`}
              style={[styles.time, { color: theme.textPrimary }]}
            >
              Rest {formatDuration(remaining)}
            </Text>
            <View style={styles.controls}>
              <TimerButton
                testID="rest-minus"
                label={`−${REST_ADJUST_S}`}
                accessibilityLabel={`${REST_ADJUST_S} seconds less`}
                onPress={() => adjust(-REST_ADJUST_S)}
              />
              <TimerButton
                testID="rest-plus"
                label={`+${REST_ADJUST_S}`}
                accessibilityLabel={`${REST_ADJUST_S} seconds more`}
                onPress={() => adjust(REST_ADJUST_S)}
              />
              <TimerButton
                testID="rest-skip"
                label="Skip"
                accessibilityLabel="Skip rest"
                onPress={skip}
              />
            </View>
          </View>
          <AlertNotice alertsAsked={alertsAsked} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 8,
  },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  time: { fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', gap: 6 },
  button: {
    minWidth: 48,
    minHeight: 44,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: { fontWeight: '600' },
  notice: { gap: 0 },
  noticeText: { fontSize: 13 },
  noticeActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16 },
  noticeButton: { minHeight: 44, justifyContent: 'center' },
});
