import * as Haptics from 'expo-haptics';
import { getDb } from '@/db/client';
import { deleteSetting, getSetting, setSetting } from '@/db/repositories/settings';
import { SETTING_KEYS } from '@/domain/settings';
import { cancelRestAlert, configureRestAlerts, scheduleRestAlert } from './notifications';
import { createRestTimerStore } from './store';

configureRestAlerts();

export const restTimerStore = createRestTimerStore({
  now: () => Date.now(),
  scheduleAlert: scheduleRestAlert,
  cancelAlert: cancelRestAlert,
  saveTimer: async (timer) => {
    await setSetting(getDb(), SETTING_KEYS.restEndsAt, String(timer.endsAt));
    await setSetting(getDb(), SETTING_KEYS.restTotalSeconds, String(timer.totalS));
  },
  clearSavedTimer: async () => {
    await deleteSetting(getDb(), SETTING_KEYS.restEndsAt);
    await deleteSetting(getDb(), SETTING_KEYS.restTotalSeconds);
  },
  loadSavedTimer: async () => {
    const endsAt = Number(await getSetting(getDb(), SETTING_KEYS.restEndsAt));
    const totalS = Number(await getSetting(getDb(), SETTING_KEYS.restTotalSeconds));
    return endsAt > 0 && totalS > 0 ? { endsAt, totalS } : null;
  },
  vibrate: () => {
    // Some devices can't vibrate, and that should never affect the timer.
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  },
});
