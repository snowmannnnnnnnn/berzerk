import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';
import { PlanMeta } from '../../types';

export const PlanRepository = {
  getAll: async (): Promise<PlanMeta[]> => {
    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.PLANS);
      const plans: PlanMeta[] = json ? JSON.parse(json) : [];
      return plans.sort((a, b) => b.importedAt.localeCompare(a.importedAt));
    }

    const db = getDB();
    if (!db) return [];
    const rows = db.getAllSync<PlanMeta>(`SELECT * FROM plans ORDER BY importedAt DESC;`);
    return rows.map((p) => ({ ...p, isActive: Boolean(p.isActive) }));
  },

  getActivePlan: async (): Promise<PlanMeta | null> => {
    const all = await PlanRepository.getAll();
    return all.find((p) => p.isActive) || null;
  },

  upsertAndActivate: async (plan: PlanMeta): Promise<void> => {
    if (Platform.OS === 'web') {
      const all = await PlanRepository.getAll();
      const updated = all
        .filter((p) => p.id !== plan.id)
        .map((p) => ({ ...p, isActive: false }));
      updated.unshift({ ...plan, isActive: true });
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.PLANS, JSON.stringify(updated));
      return;
    }

    const db = getDB();
    if (db) {
      db.withTransactionSync(() => {
        db.runSync(`UPDATE plans SET isActive = 0;`);
        db.runSync(
          `INSERT OR REPLACE INTO plans (id, name, startDate, endDate, durationWeeks, notes, isActive, importedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            plan.id,
            plan.name,
            plan.startDate || null,
            plan.endDate || null,
            plan.durationWeeks ?? null,
            plan.notes || null,
            1,
            plan.importedAt,
          ]
        );
      });
    }
  },
};
