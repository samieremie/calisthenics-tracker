import type { RestTimer } from '@/domain/restTimer';
import { createRestTimerStore, type RestTimerDeps } from '@/features/restTimer/store';

function setup(saved: RestTimer | null = null) {
  let now = 1000;
  const deps = {
    now: () => now,
    scheduleAlert: jest.fn(),
    cancelAlert: jest.fn(),
    saveTimer: jest.fn(),
    clearSavedTimer: jest.fn(),
    loadSavedTimer: jest.fn(async () => saved),
    vibrate: jest.fn(),
  } satisfies RestTimerDeps;
  const store = createRestTimerStore(deps);
  return {
    deps,
    store,
    state: () => store.getState(),
    advance: (ms: number) => {
      now += ms;
    },
  };
}

describe('rest timer store', () => {
  it('saves the timer and schedules an alert for its end', () => {
    const { deps, state } = setup();
    state().start(90, true);
    expect(state().timer).toEqual({ endsAt: 91000, totalS: 90 });
    expect(deps.saveTimer).toHaveBeenCalledWith({ endsAt: 91000, totalS: 90 });
    expect(deps.scheduleAlert).toHaveBeenCalledWith(91000, true);
  });

  it('a new set restarts the rest from its full length', () => {
    const { deps, state, advance } = setup();
    state().start(90, true);
    advance(60_000);
    state().start(90, false);
    expect(state().timer?.endsAt).toBe(151000);
    expect(deps.scheduleAlert).toHaveBeenLastCalledWith(151000, false);
  });

  it('reschedules the alert when time is adjusted', () => {
    const { deps, state } = setup();
    state().start(90, true);
    state().adjust(15);
    expect(deps.scheduleAlert).toHaveBeenLastCalledWith(106000, true);
    expect(deps.saveTimer).toHaveBeenLastCalledWith({ endsAt: 106000, totalS: 105 });
    state().adjust(-30);
    expect(deps.scheduleAlert).toHaveBeenLastCalledWith(76000, true);
  });

  it('treats removing all the time left as a skip, with no alert', () => {
    const { deps, state, advance } = setup();
    state().start(90, true);
    advance(80_000);
    state().adjust(-15);
    expect(state().timer).toBeNull();
    expect(deps.cancelAlert).toHaveBeenCalled();
    expect(deps.vibrate).not.toHaveBeenCalled();
  });

  it('skip cancels the alert and clears what was saved', () => {
    const { deps, state } = setup();
    state().start(90, true);
    state().skip();
    expect(state().timer).toBeNull();
    expect(deps.cancelAlert).toHaveBeenCalledTimes(1);
    expect(deps.clearSavedTimer).toHaveBeenCalledTimes(1);
  });

  it('skip does nothing without a timer', () => {
    const { deps, state } = setup();
    state().skip();
    expect(deps.cancelAlert).not.toHaveBeenCalled();
  });

  it('vibrates once on reaching zero', () => {
    const { deps, state, advance } = setup();
    state().start(90, true);
    advance(89_000);
    state().tick();
    expect(state().finished).toBe(false);
    advance(1_000);
    state().tick();
    state().tick();
    expect(state().finished).toBe(true);
    expect(deps.vibrate).toHaveBeenCalledTimes(1);
    expect(deps.clearSavedTimer).toHaveBeenCalledTimes(1);
  });

  it('does not vibrate late after coming back from a locked phone', () => {
    const { deps, state, advance } = setup();
    state().start(90, true);
    advance(300_000);
    state().tick();
    expect(state().finished).toBe(true);
    expect(deps.vibrate).not.toHaveBeenCalled();
  });

  it('ignores adjustments after finishing', () => {
    const { deps, state, advance } = setup();
    state().start(90, true);
    advance(90_000);
    state().tick();
    deps.scheduleAlert.mockClear();
    state().adjust(15);
    expect(deps.scheduleAlert).not.toHaveBeenCalled();
  });

  it('picks up a running rest after the app is closed and reopened', async () => {
    const { deps, state } = setup({ endsAt: 61000, totalS: 90 });
    await state().restore(true);
    expect(state().timer).toEqual({ endsAt: 61000, totalS: 90 });
    expect(deps.scheduleAlert).toHaveBeenCalledWith(61000, true);
  });

  it('drops a saved rest that ended while the app was closed', async () => {
    const { deps, state } = setup({ endsAt: 500, totalS: 90 });
    await state().restore(true);
    expect(state().timer).toBeNull();
    expect(deps.clearSavedTimer).toHaveBeenCalled();
    expect(deps.scheduleAlert).not.toHaveBeenCalled();
  });

  it('does not replace a running timer when restoring', async () => {
    const { deps, state } = setup({ endsAt: 5000, totalS: 90 });
    state().start(90, true);
    await state().restore(true);
    expect(state().timer?.endsAt).toBe(91000);
    expect(deps.loadSavedTimer).not.toHaveBeenCalled();
  });

  it('can schedule the alert again once alerts are allowed', () => {
    const { deps, state } = setup();
    state().rescheduleAlert();
    expect(deps.scheduleAlert).not.toHaveBeenCalled();
    state().start(90, true);
    deps.scheduleAlert.mockClear();
    state().rescheduleAlert();
    expect(deps.scheduleAlert).toHaveBeenCalledWith(91000, true);
  });
});
