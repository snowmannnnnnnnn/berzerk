import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';
import { BodyMetric } from '../../types';

export const BodyMetricRepository = {
  getAll: async (): Promise<BodyMetric[]> => {
    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.METRICS);
      const metrics: BodyMetric[] = json ? JSON.parse(json) : [];
      return metrics.sort((a, b) => b.dateString.localeCompare(a.dateString));
    }

    const db = getDB();
    if (!db) return [];

    return db.getAllSync<BodyMetric>(`SELECT * FROM body_metrics ORDER BY dateString DESC;`);
  },

  getLatest: async (): Promise<BodyMetric | null> => {
    const all = await BodyMetricRepository.getAll();
    return all.length > 0 ? all[0] : null;
  },

  save: async (metric: Omit<BodyMetric, 'id' | 'createdAt'>): Promise<BodyMetric> => {
    const id = `bm_${metric.dateString}`;
    const createdAt = new Date().toISOString();
    const newMetric: BodyMetric = {
      ...metric,
      id,
      createdAt,
    };

    if (Platform.OS === 'web') {
      const all = await BodyMetricRepository.getAll();
      const existingIdx = all.findIndex((m) => m.dateString === metric.dateString);
      if (existingIdx >= 0) {
        all[existingIdx] = newMetric;
      } else {
        all.unshift(newMetric);
      }
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.METRICS, JSON.stringify(all));
      return newMetric;
    }

    const db = getDB();
    if (db) {
      db.runSync(
        `INSERT OR REPLACE INTO body_metrics (id, dateString, weightKg, bodyFatPct, chestCm, waistCm, armsCm, thighsCm, notes, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          id,
          newMetric.dateString,
          newMetric.weightKg,
          newMetric.bodyFatPct || null,
          newMetric.chestCm || null,
          newMetric.waistCm || null,
          newMetric.armsCm || null,
          newMetric.thighsCm || null,
          newMetric.notes || null,
          createdAt,
        ]
      );
    }

    return newMetric;
  },

  delete: async (id: string): Promise<void> => {
    if (Platform.OS === 'web') {
      const all = await BodyMetricRepository.getAll();
      await AsyncStorage.setItem(
        WEB_STORAGE_KEYS.METRICS,
        JSON.stringify(all.filter((m) => m.id !== id))
      );
      return;
    }

    const db = getDB();
    if (db) {
      db.runSync(`DELETE FROM body_metrics WHERE id = ?;`, [id]);
    }
  },

  getRollingAverages: async (): Promise<{ date: string; weight: number; rollingAvg: number }[]> => {
    const all = await BodyMetricRepository.getAll();
    // Sort chronological (oldest to newest)
    const sorted = [...all].sort((a, b) => a.dateString.localeCompare(b.dateString));

    return sorted.map((item, index) => {
      // Calculate 7-day trailing average
      const windowStart = Math.max(0, index - 6);
      const window = sorted.slice(windowStart, index + 1);
      const sum = window.reduce((acc, curr) => acc + curr.weightKg, 0);
      const avg = Math.round((sum / window.length) * 10) / 10;

      return {
        date: item.dateString,
        weight: item.weightKg,
        rollingAvg: avg,
      };
    });
  },
};
