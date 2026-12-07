import { Platform } from 'react-native';
import type * as NotificationsType from 'expo-notifications';
import { NotificationSettings } from '../types';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import { CycleRepository, SETTINGS_KEYS } from '../database/repositories/cycleRepository';
import { estimateRoutineMinutes } from './restRules';

let handlerConfigured = false;

const getNotificationsModule = (): typeof NotificationsType | null => {
  if (Platform.OS === 'web') {
    return null;
  }
  const mod = require('expo-notifications') as typeof NotificationsType;
  if (!handlerConfigured) {
    mod.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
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
      title: 'BERZERK Workout Reminder',
      body: "Import a training plan to schedule today's workout.",
    };
  }

  if (nextUp.kind === 'rest') {
    const nextName = nextUp.nextWorkoutAfterRest?.name;
    return {
      title: 'Rest Day',
      body: nextName ? `Recovery day. Up next: ${nextName}.` : 'Scheduled recovery day.',
    };
  }

  const r = nextUp.routine;
  const exCount = r.exercises?.length || 0;
  const estMin = estimateRoutineMinutes(r);
  const title = activeDeload ? `Deload · ${r.name}` : `Today's Lift: ${r.name}`;
  const body = `${exCount} exercise${exCount === 1 ? '' : 's'} ready · ~${estMin} min`;
  return { title, body };
};

export const syncDailyWorkoutNotification = async (): Promise<void> => {
  const Notifications = getNotificationsModule();
  if (!Notifications) return;

  try {
    const prevId = await SettingsRepository.get(SETTINGS_KEYS.NOTIF_SCHEDULED_ID);
    if (prevId) {
      await Notifications.cancelScheduledNotificationAsync(prevId).catch(() => {});
      await SettingsRepository.remove(SETTINGS_KEYS.NOTIF_SCHEDULED_ID);
    }

    const settings = await getNotificationSettings();
    if (!settings.enabled) return;

    const granted = await requestNotificationPermission();
    if (!granted) return;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('daily-workout', {
        name: 'Daily Workout Reminders',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    const { title, body } = await buildTodayNotificationContent();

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
