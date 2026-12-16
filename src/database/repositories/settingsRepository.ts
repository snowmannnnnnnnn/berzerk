import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';

export const SettingsRepository = {
  get: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SETTINGS);
      const map: Record<string, string> = json ? JSON.parse(json) : {};
      return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : null;
    }

    const db = getDB();
    if (!db) return null;
    const row = db.getFirstSync<{ value: string }>(`SELECT value FROM app_settings WHERE key = ?;`, [key]);
    return row ? row.value : null;
  },

  set: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SETTINGS);
      const map: Record<string, string> = json ? JSON.parse(json) : {};
      map[key] = value;
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.SETTINGS, JSON.stringify(map));
      return;
    }

    const db = getDB();
    if (db) {
      db.runSync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);`, [key, value]);
    }
  },

  setAsync: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SETTINGS);
      const map: Record<string, string> = json ? JSON.parse(json) : {};
      map[key] = value;
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.SETTINGS, JSON.stringify(map));
      return;
    }

    const db = getDB();
    if (db) {
      await db.runAsync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);`, [key, value]);
    }
  },

  remove: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SETTINGS);
      const map: Record<string, string> = json ? JSON.parse(json) : {};
      delete map[key];
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.SETTINGS, JSON.stringify(map));
      return;
    }

    const db = getDB();
    if (db) {
      db.runSync(`DELETE FROM app_settings WHERE key = ?;`, [key]);
    }
  },

  getJSON: async <T>(key: string, fallback: T): Promise<T> => {
    const raw = await SettingsRepository.get(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },

  setJSON: async <T>(key: string, value: T): Promise<void> => {
    await SettingsRepository.set(key, JSON.stringify(value));
  },

  setJSONAsync: async <T>(key: string, value: T): Promise<void> => {
    await SettingsRepository.setAsync(key, JSON.stringify(value));
  },
};
