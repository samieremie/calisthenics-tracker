import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export type AlertPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

const REST_ALERT_ID = 'rest-timer';
const ANDROID_CHANNEL = 'rest-timer';
const supported = Platform.OS !== 'web';

// Changes run strictly in order, so skipping a rest can't overtake the schedule call before it
// and leave a stray alert behind.
let queue: Promise<unknown> = Promise.resolve();
function enqueue(task: () => Promise<unknown>): Promise<void> {
  queue = queue.then(task).catch((error) => console.warn('Rest alert failed', error));
  return queue.then(() => undefined);
}

/** In the app, the timer on screen shows rest is over, so the alert only adds its sound. */
export function configureRestAlerts(): void {
  if (!supported) return;
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: !!notification.request.content.sound,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync(ANDROID_CHANNEL, {
      name: 'Rest timer',
      // eslint-disable-next-line import/namespace -- re-exported; the linter can't follow it.
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

export async function getAlertPermission(): Promise<AlertPermission> {
  if (!supported) return 'unsupported';
  const { status } = await Notifications.getPermissionsAsync();
  return status;
}

export async function requestAlertPermission(): Promise<AlertPermission> {
  if (!supported) return 'unsupported';
  const { status } = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return status;
}

/** Using one fixed ID means a new alert always replaces the previous one. */
export function scheduleRestAlert(endsAt: number, sound: boolean): Promise<void> {
  if (!supported) return Promise.resolve();
  return enqueue(async () => {
    if ((await getAlertPermission()) !== 'granted') return;
    await Notifications.scheduleNotificationAsync({
      identifier: REST_ALERT_ID,
      content: {
        title: 'Rest over',
        body: 'Time for your next set.',
        sound: sound ? 'default' : false,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(endsAt),
        channelId: ANDROID_CHANNEL,
      },
    });
  });
}

export function cancelRestAlert(): Promise<void> {
  if (!supported) return Promise.resolve();
  return enqueue(() => Notifications.cancelScheduledNotificationAsync(REST_ALERT_ID));
}
