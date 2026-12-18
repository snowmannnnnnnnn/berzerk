import { AppState, Platform } from 'react-native';
import type * as NotificationsType from 'expo-notifications';
import { NotificationSettings } from '../types';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import { CycleRepository, SETTINGS_KEYS } from '../database/repositories/cycleRepository';
import { estimateRoutineMinutes } from './restRules';

const REST_NOTIF_ID_KEY = 'rest_timer_notif_id';
const REST_NOTIF_FIXED_ID = 'berzerk-rest-over';
const REST_NOTIF_ASKED_KEY = 'rest_timer_perm_asked_v1';
const DAILY_NOTIF_SIG_KEY = 'notifications.lastSyncSig';

let handlerConfigured = false;
let restNotifSeq = 0;
let cachedRestNotif: { id: string; endsAtMs: number; exerciseName?: string } | null | undefined =
  undefined;
let cachedNotifPermGranted: boolean | null = null;
let mayHaveDeliveredRestNotif = true;

const getNotificationsModule = (): typeof NotificationsType | null => {
  if (Platform.OS === 'web') {
    return null;
  }
  const mod = require('expo-notifications') as typeof NotificationsType;
  if (!handlerConfigured) {
    mod.setNotificationHandler({
      handleNotification: async (notification) => {
        const isRestTimer = notification?.request?.content?.data?.kind === 'rest-timer';
        const isForeground = AppState.currentState === 'active';
        if (isRestTimer && isForeground) {
          return {
            shouldShowBanner: false,
            shouldShowList: false,
            shouldPlaySound: false,
            shouldSetBadge: false,
          };
        }
        return {
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        };
      },
    });
    handlerConfigured = true;
  }
  return mod;
};

export const getNotificationSettings = async (): Promise<NotificationSettings> => {
  const enabledStr = await SettingsRepository.get(SETTINGS_KEYS.NOTIF_ENABLED);
  const hourStr = await SettingsRepository.get(SETTINGS_KEYS.NOTIF_HOUR);
  const minStr = await SettingsRepository.get(SETTINGS_KEYS.NOTIF_MINUTE);

  const hour = hourStr !== null ? parseInt(hourStr, 10) : 8;
  const minute = minStr !== null ? parseInt(minStr, 10) : 0;

  return {
    enabled: enabledStr === 'true',
    hour: Number.isNaN(hour) ? 8 : Math.min(23, Math.max(0, hour)),
    minute: Number.isNaN(minute) ? 0 : Math.min(59, Math.max(0, minute)),
  };
};

export const saveNotificationSettings = async (settings: NotificationSettings): Promise<void> => {
  await SettingsRepository.set(SETTINGS_KEYS.NOTIF_ENABLED, settings.enabled ? 'true' : 'false');
  await SettingsRepository.set(SETTINGS_KEYS.NOTIF_HOUR, String(settings.hour));
  await SettingsRepository.set(SETTINGS_KEYS.NOTIF_MINUTE, String(settings.minute));
};

export const requestNotificationPermission = async (): Promise<boolean> => {
  const Notifications = getNotificationsModule();
  if (!Notifications) return false;

  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === 'granted') return true;

  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === 'granted';
};

export const buildTodayNotificationContent = async (): Promise<{ title: string; body: string }> => {
  const nextUp = await CycleRepository.getNextUp();
  const activeDeload = await CycleRepository.getActiveDeload();

  if (!nextUp) {
    return {
      title: 'BERZERK // DAILY BRIEF',
      body: 'IMPORT A TRAINING PLAN TO SCHEDULE YOUR NEXT SESSION.',
    };
  }

  if (nextUp.kind === 'rest') {
    const nextName = nextUp.nextWorkoutAfterRest?.name;
    return {
      title: 'REST DAY // RECOVERY',
      body: nextName ? `RECOVERY DAY · NEXT UP: ${nextName.toUpperCase()}` : 'SCHEDULED RECOVERY DAY.',
    };
  }

  const r = nextUp.routine;
  const exCount = r.exercises?.length || 0;
  const estMin = estimateRoutineMinutes(r);
  const title = activeDeload ? `DELOAD // ${r.name.toUpperCase()}` : `NEXT UP // ${r.name.toUpperCase()}`;
  const body = `${exCount} EX READY · ~${estMin} MIN`;
  return { title, body };
};

export const syncDailyWorkoutNotification = async (): Promise<void> => {
  const Notifications = getNotificationsModule();
  if (!Notifications) return;

  try {
    const [settings, prevId, prevSig] = await Promise.all([
      getNotificationSettings(),
      SettingsRepository.get(SETTINGS_KEYS.NOTIF_SCHEDULED_ID),
      SettingsRepository.get(DAILY_NOTIF_SIG_KEY),
    ]);

    if (!settings.enabled) {
      if (prevId) {
        await Notifications.cancelScheduledNotificationAsync(prevId).catch(() => {});
        await SettingsRepository.remove(SETTINGS_KEYS.NOTIF_SCHEDULED_ID);
      }
      if (prevSig) {
        await SettingsRepository.remove(DAILY_NOTIF_SIG_KEY);
      }
      return;
    }

    const granted = await requestNotificationPermission();
    cachedNotifPermGranted = granted;
    if (!granted) return;

    const { title, body } = await buildTodayNotificationContent();
    const sig = `${settings.hour}:${settings.minute}|${title}|${body}`;
    if (prevId && prevSig === sig) {
      return;
    }

    if (prevId) {
      await Notifications.cancelScheduledNotificationAsync(prevId).catch(() => {});
      await SettingsRepository.remove(SETTINGS_KEYS.NOTIF_SCHEDULED_ID);
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('daily-workout', {
        name: 'Daily Workout Reminders',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: settings.hour,
        minute: settings.minute,
      },
    });

    await SettingsRepository.set(SETTINGS_KEYS.NOTIF_SCHEDULED_ID, id);
    await SettingsRepository.set(DAILY_NOTIF_SIG_KEY, sig);
  } catch (err) {
    console.warn('Failed to sync daily notification:', err);
  }
};

export const sendTestNotification = async (): Promise<{ ok: boolean; message: string }> => {
  const Notifications = getNotificationsModule();
  if (!Notifications) {
    return {
      ok: false,
      message: 'OS push reminders fire on iOS/Android devices (Expo Go / native build).',
    };
  }

  const granted = await requestNotificationPermission();
  if (!granted) {
    return {
      ok: false,
      message: 'Notification permission was denied in system settings.',
    };
  }

  const { title, body } = await buildTodayNotificationContent();
  await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: true },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2,
    },
  });

  return { ok: true, message: 'Test notification scheduled (fires in 2s).' };
};

export const formatReminderTime = (hour: number, minute: number): string => {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const mStr = String(minute).padStart(2, '0');
  return `${h12}:${mStr} ${period}`;
};

export const primeRestNotificationPermission = async (): Promise<void> => {
  if (cachedNotifPermGranted === true) return;
  const Notifications = getNotificationsModule();
  if (!Notifications) return;

  try {
    const existingPerm = await Notifications.getPermissionsAsync();
    let granted = existingPerm.status === 'granted';
    if (!granted) {
      const alreadyAsked = await SettingsRepository.get(REST_NOTIF_ASKED_KEY);
      if (alreadyAsked === 'true') {
        cachedNotifPermGranted = false;
        return;
      }
      await SettingsRepository.set(REST_NOTIF_ASKED_KEY, 'true');
      const requested = await Notifications.requestPermissionsAsync();
      granted = requested.status === 'granted';
    }
    cachedNotifPermGranted = granted;
  } catch {
    // non-fatal
  }
};

export const dismissDeliveredRestNotifications = async (): Promise<void> => {
  if (!mayHaveDeliveredRestNotif) return;
  const Notifications = getNotificationsModule();
  if (!Notifications) {
    mayHaveDeliveredRestNotif = false;
    return;
  }

  try {
    await Notifications.dismissNotificationAsync(REST_NOTIF_FIXED_ID).catch(() => {});
    const presented = await Notifications.getPresentedNotificationsAsync().catch(() => []);
    for (const item of presented) {
      const kind = item?.request?.content?.data?.kind;
      const ident = item?.request?.identifier;
      if (kind === 'rest-timer' && ident) {
        await Notifications.dismissNotificationAsync(ident).catch(() => {});
      }
    }
    mayHaveDeliveredRestNotif = false;
  } catch {
    // non-fatal
  }
};

export const cancelRestEndNotification = async (): Promise<void> => {
  restNotifSeq += 1;
  const Notifications = getNotificationsModule();
  if (!Notifications) {
    cachedRestNotif = null;
    mayHaveDeliveredRestNotif = false;
    return;
  }

  try {
    await Notifications.cancelScheduledNotificationAsync(REST_NOTIF_FIXED_ID).catch(() => {});
    if (cachedRestNotif !== null) {
      const prevId =
        cachedRestNotif !== undefined
          ? cachedRestNotif.id
          : await SettingsRepository.get(REST_NOTIF_ID_KEY);
      if (prevId && prevId !== REST_NOTIF_FIXED_ID) {
        await Notifications.cancelScheduledNotificationAsync(prevId).catch(() => {});
      }
      await SettingsRepository.remove(REST_NOTIF_ID_KEY).catch(() => {});
      cachedRestNotif = null;
    }
    await dismissDeliveredRestNotifications();
  } catch {
    // non-fatal
  }
};

export const scheduleRestEndNotification = async (
  endsAtMs: number,
  exerciseName?: string
): Promise<void> => {
  if (
    cachedRestNotif &&
    cachedRestNotif.endsAtMs === endsAtMs &&
    cachedRestNotif.exerciseName === exerciseName
  ) {
    return;
  }

  const mySeq = ++restNotifSeq;
  const Notifications = getNotificationsModule();
  if (!Notifications) return;

  const secondsLeft = Math.round((endsAtMs - Date.now()) / 1000);
  if (secondsLeft < 2) {
    await cancelRestEndNotification();
    return;
  }

  try {
    await Notifications.cancelScheduledNotificationAsync(REST_NOTIF_FIXED_ID).catch(() => {});
    const prevId =
      cachedRestNotif !== undefined
        ? cachedRestNotif?.id ?? null
        : await SettingsRepository.get(REST_NOTIF_ID_KEY);
    if (prevId && prevId !== REST_NOTIF_FIXED_ID) {
      await Notifications.cancelScheduledNotificationAsync(prevId).catch(() => {});
    }
    if (prevId) {
      await SettingsRepository.remove(REST_NOTIF_ID_KEY).catch(() => {});
    }
    cachedRestNotif = null;

    if (mySeq !== restNotifSeq) return;

    let granted = cachedNotifPermGranted === true;
    if (!granted) {
      const existingPerm = await Notifications.getPermissionsAsync();
      granted = existingPerm.status === 'granted';
      if (!granted) {
        const alreadyAsked = await SettingsRepository.get(REST_NOTIF_ASKED_KEY);
        if (alreadyAsked === 'true') {
          cachedNotifPermGranted = false;
          return;
        }
        await SettingsRepository.set(REST_NOTIF_ASKED_KEY, 'true');
        const requested = await Notifications.requestPermissionsAsync();
        granted = requested.status === 'granted';
        if (!granted) {
          cachedNotifPermGranted = false;
          return;
        }
      }
      cachedNotifPermGranted = true;
    }

    if (mySeq !== restNotifSeq) return;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('rest-timer', {
        name: 'Rest Timer Alerts',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    const body = exerciseName
      ? `Next set of ${exerciseName} is ready.`
      : 'Time for your next working set.';

    const id = await Notifications.scheduleNotificationAsync({
      identifier: REST_NOTIF_FIXED_ID,
      content: {
        title: 'Rest Over — Time to Lift!',
        body,
        sound: true,
        data: { kind: 'rest-timer' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: secondsLeft,
      },
    });

    if (mySeq !== restNotifSeq) {
      await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
      return;
    }

    mayHaveDeliveredRestNotif = true;
    cachedRestNotif = { id, endsAtMs, exerciseName };
    await SettingsRepository.set(REST_NOTIF_ID_KEY, id);
  } catch {
    // Never interrupt active workout if OS notification fails
  }
};

