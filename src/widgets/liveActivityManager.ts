import { Platform } from 'react-native';
import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import {
  DEFAULT_PALETTE_ID,
  getPaletteById,
  PaletteId,
} from '../theme/palettes';
import {
  BerzerkRestActivityProps,
  DEFAULT_LIVE_ACTIVITY_MODE,
  LIVE_ACTIVITY_MODE_KEY,
  LiveActivityMode,
} from './liveActivityTypes';

function canUseLiveActivities(): boolean {
  if (Platform.OS !== 'ios') return false;
  if (isRunningInExpoGo()) return false;
  return Boolean(requireOptionalNativeModule('ExpoWidgets'));
}

export async function getLiveActivityMode(): Promise<LiveActivityMode> {
  try {
    const raw = await SettingsRepository.get(LIVE_ACTIVITY_MODE_KEY);
    if (raw === 'whole' || raw === 'rest' || raw === 'off') {
      return raw;
    }
  } catch {
    // ignore
  }
  return DEFAULT_LIVE_ACTIVITY_MODE;
}

async function resolveLiveActivityAccent(): Promise<string> {
  try {
    const saved = await SettingsRepository.get('theme.paletteId');
    const palette = getPaletteById((saved as PaletteId) || DEFAULT_PALETTE_ID);
    return palette.dark.primary;
  } catch {
    return '#91A8C0';
  }
}

export async function endRestLiveActivity(): Promise<void> {
  if (!canUseLiveActivities()) return;

  try {
    const { BerzerkRestLiveActivity } = require('./BerzerkRestLiveActivity') as typeof import('./BerzerkRestLiveActivity');
    const instances = BerzerkRestLiveActivity.getInstances();
    for (const inst of instances) {
      await inst.end('immediate');
    }
  } catch {
    // Live Activities are best-effort and must never interrupt workouts.
  }
}

export async function syncWorkoutLiveActivity(
  input: Omit<BerzerkRestActivityProps, 'accentHex'> & { accentHex?: string }
): Promise<void> {
  if (!canUseLiveActivities()) return;

  try {
    const mode = await getLiveActivityMode();
    if (mode === 'off') {
      await endRestLiveActivity();
      return;
    }
    if (mode === 'rest' && !input.isResting) {
      await endRestLiveActivity();
      return;
    }

    const accentHex = input.accentHex || (await resolveLiveActivityAccent());
    const cleanProps: BerzerkRestActivityProps = {
      workoutName: String(input.workoutName || 'BERZERK'),
      exerciseName: String(input.exerciseName || input.workoutName || 'Workout'),
      setLabel: String(input.setLabel || ''),
      isResting: Boolean(input.isResting),
      restStartedAtMs: Number.isFinite(input.restStartedAtMs) ? input.restStartedAtMs : 0,
      restEndsAtMs: Number.isFinite(input.restEndsAtMs) ? input.restEndsAtMs : 0,
      workoutStartedAtMs: Number.isFinite(input.workoutStartedAtMs)
        ? input.workoutStartedAtMs
        : Date.now(),
      accentHex,
    };

    const staleDate = cleanProps.isResting && cleanProps.restEndsAtMs > Date.now()
      ? new Date(cleanProps.restEndsAtMs + 60 * 1000)
      : new Date(Date.now() + 4 * 60 * 60 * 1000);

    const { BerzerkRestLiveActivity } = require('./BerzerkRestLiveActivity') as typeof import('./BerzerkRestLiveActivity');
    const instances = BerzerkRestLiveActivity.getInstances();

    if (instances.length > 0) {
      await instances[0].update(cleanProps, staleDate);
      // Clean up any duplicate stray instances if present
      for (let i = 1; i < instances.length; i++) {
        await instances[i].end('immediate');
      }
    } else {
      BerzerkRestLiveActivity.start(cleanProps, 'berzerk://home', staleDate);
    }
  } catch {
    // Never interrupt workout logging if ActivityKit rejects (e.g., disabled in iOS Settings).
  }
}
