import { createStore } from 'zustand/vanilla';
import { adjustRest, isRestOver, startRest, type RestTimer } from '@/domain/restTimer';

/** Everything that touches the outside world, so the timer's behaviour can be tested. */
export type RestTimerDeps = {
  now: () => number;
  scheduleAlert: (endsAt: number, sound: boolean) => void | Promise<void>;
  cancelAlert: () => void | Promise<void>;
  saveTimer: (timer: RestTimer) => void | Promise<void>;
  clearSavedTimer: () => void | Promise<void>;
  loadSavedTimer: () => Promise<RestTimer | null>;
  vibrate: () => void;
};

export type RestTimerState = {
  timer: RestTimer | null;
  /** The timer reached zero and is waiting to be dismissed or replaced. */
  finished: boolean;
  sound: boolean;
  start: (seconds: number, sound: boolean) => void;
  adjust: (deltaS: number) => void;
  skip: () => void;
  tick: () => void;
  restore: (sound: boolean) => Promise<void>;
  rescheduleAlert: () => void;
};

/** A phone that was locked at zero has already had the notification, so don't vibrate again late. */
const VIBRATE_WINDOW_MS = 2000;

export function createRestTimerStore(deps: RestTimerDeps) {
  return createStore<RestTimerState>((set, get) => ({
    timer: null,
    finished: false,
    sound: true,

    start: (seconds, sound) => {
      const timer = startRest(deps.now(), seconds);
      set({ timer, finished: false, sound });
      void deps.saveTimer(timer);
      void deps.scheduleAlert(timer.endsAt, sound);
    },

    adjust: (deltaS) => {
      const { timer, finished, sound, skip } = get();
      if (!timer || finished) return;
      const next = adjustRest(timer, deps.now(), deltaS);
      if (!next) {
        skip();
        return;
      }
      set({ timer: next });
      void deps.saveTimer(next);
      void deps.scheduleAlert(next.endsAt, sound);
    },

    skip: () => {
      if (!get().timer) return;
      set({ timer: null, finished: false });
      void deps.cancelAlert();
      void deps.clearSavedTimer();
    },

    tick: () => {
      const { timer, finished } = get();
      if (!timer || finished) return;
      const now = deps.now();
      if (!isRestOver(timer, now)) return;
      set({ finished: true });
      void deps.clearSavedTimer();
      if (now - timer.endsAt <= VIBRATE_WINDOW_MS) deps.vibrate();
    },

    restore: async (sound) => {
      if (get().timer) return;
      const saved = await deps.loadSavedTimer();
      if (!saved) return;
      if (isRestOver(saved, deps.now())) {
        await deps.clearSavedTimer();
        return;
      }
      set({ timer: saved, finished: false, sound });
      void deps.scheduleAlert(saved.endsAt, sound);
    },

    rescheduleAlert: () => {
      const { timer, finished, sound } = get();
      if (timer && !finished) void deps.scheduleAlert(timer.endsAt, sound);
    },
  }));
}
