import { AppState, type AppStateStatus, type NativeEventSubscription } from 'react-native';

type TickListener = () => void;

const listeners = new Set<TickListener>();
let intervalId: ReturnType<typeof setInterval> | null = null;
let appStateSub: NativeEventSubscription | null = null;

function emitTick(): void {
  for (const listener of Array.from(listeners)) {
    try {
      listener();
    } catch {
      // Keep other subscribers ticking even if one listener throws.
    }
  }
}

function stopInterval(): void {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

function syncIntervalWithAppState(
  state: AppStateStatus | string | null | undefined = AppState.currentState
): void {
  if (state === 'active' && listeners.size > 0) {
    if (intervalId === null) {
      intervalId = setInterval(emitTick, 1000);
    }
  } else {
    stopInterval();
  }
}

function ensureAppStateListener(): void {
  if (appStateSub) return;
  appStateSub = AppState.addEventListener('change', (nextState) => {
    if (nextState === 'active') {
      emitTick();
      syncIntervalWithAppState(nextState);
    } else {
      stopInterval();
    }
  });
}

function teardownIfEmpty(): void {
  if (listeners.size > 0) return;
  stopInterval();
  if (appStateSub) {
    appStateSub.remove();
    appStateSub = null;
  }
}

/**
 * Shared 1Hz foreground ticker. Runs a single setInterval only while
 * AppState is 'active' and at least one visible subscriber is registered.
 */
export function subscribeForegroundTick(listener: TickListener): () => void {
  listeners.add(listener);
  ensureAppStateListener();
  syncIntervalWithAppState();

  return () => {
    listeners.delete(listener);
    teardownIfEmpty();
  };
}
