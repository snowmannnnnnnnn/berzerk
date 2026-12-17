import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';
import { DeloadWindow, PlanMeta } from '../../types';
import { RoutineRepository } from './routineRepository';
import { SettingsRepository } from './settingsRepository';
import {
  PLAN_SCHEDULE_PREFIX,
  SETTINGS_KEYS,
  StoredPlanScheduleSnapshot,
} from './cycleRepository';
import { getTodayDateString } from '../../utils/dateUtils';
import { WeeklySchedule } from '../../plan/planTypes';
import { getWeekdayKey, hasWeeklySchedule } from '../../utils/scheduleProjection';

const syncNotifsAndWidgets = () => {
  try {
    const notifMod = require('../../utils/notifications') as typeof import('../../utils/notifications');
    notifMod.syncDailyWorkoutNotification().catch(() => {});
  } catch {
    // ignore
  }
  try {
    const widgetMod = require('../../widgets/syncWidgets') as typeof import('../../widgets/syncWidgets');
    widgetMod.syncBerzerkWidgets().catch(() => {});
  } catch {
    // ignore
  }
};

const snapshotCurrentPlanSchedule = async (excludePlanId?: string): Promise<void> => {
  const currentId =
    (await SettingsRepository.get(SETTINGS_KEYS.ACTIVE_PLAN_ID)) ||
    (await PlanRepository.getActivePlan())?.id;
  if (!currentId || currentId === excludePlanId) return;

  const [cycle, ws, deloads] = await Promise.all([
    SettingsRepository.getJSON<string[]>(SETTINGS_KEYS.CYCLE, []),
    SettingsRepository.getJSON<WeeklySchedule | null>(SETTINGS_KEYS.WEEKLY_SCHEDULE, null),
    SettingsRepository.getJSON<DeloadWindow[]>(SETTINGS_KEYS.DELOADS, []),
  ]);

  const snapshot: StoredPlanScheduleSnapshot = {
    cycle: Array.isArray(cycle) ? cycle : [],
    weeklySchedule: hasWeeklySchedule(ws) ? ws : null,
    deloads: Array.isArray(deloads) ? deloads : [],
  };
  await SettingsRepository.setJSON(`${PLAN_SCHEDULE_PREFIX}${currentId}`, snapshot);
};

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

  updateMeta: async (plan: PlanMeta): Promise<void> => {
    if (Platform.OS === 'web') {
      const all = await PlanRepository.getAll();
      const updated = all.map((p) => (p.id === plan.id ? { ...p, ...plan } : p));
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.PLANS, JSON.stringify(updated));
      return;
    }

    const db = getDB();
    if (db) {
      db.runSync(
        `UPDATE plans
         SET name = ?, startDate = ?, endDate = ?, durationWeeks = ?, notes = ?
         WHERE id = ?;`,
        [
          plan.name,
          plan.startDate || null,
          plan.endDate || null,
          plan.durationWeeks ?? null,
          plan.notes || null,
          plan.id,
        ]
      );
    }
  },

  createBlankPlan: async (rawName: string): Promise<PlanMeta> => {
    await snapshotCurrentPlanSchedule();

    const name = rawName.trim() || 'Custom Plan';
    const newPlan: PlanMeta = {
      id: `custom-${Date.now()}`,
      name,
      isActive: true,
      importedAt: new Date().toISOString(),
    };

    await PlanRepository.upsertAndActivate(newPlan);
    await RoutineRepository.setPlanRoutinesActive(newPlan.id);
    await SettingsRepository.set(SETTINGS_KEYS.ACTIVE_PLAN_ID, newPlan.id);
    await SettingsRepository.setJSON(SETTINGS_KEYS.CYCLE, []);
    await SettingsRepository.remove(SETTINGS_KEYS.WEEKLY_SCHEDULE);
    await SettingsRepository.setJSON(SETTINGS_KEYS.DELOADS, []);
    await SettingsRepository.setJSON(`${PLAN_SCHEDULE_PREFIX}${newPlan.id}`, {
      cycle: [],
      weeklySchedule: null,
      deloads: [],
    } satisfies StoredPlanScheduleSnapshot);
    await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, '0');
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_MANUAL_OVERRIDE_DATE);
    await SettingsRepository.remove(SETTINGS_KEYS.DATE_OVERRIDES);

    syncNotifsAndWidgets();
    return newPlan;
  },

  switchActivePlan: async (planId: string): Promise<void> => {
    const all = await PlanRepository.getAll();
    const target = all.find((p) => p.id === planId);
    if (!target || target.isActive) return;

    await snapshotCurrentPlanSchedule(planId);

    await PlanRepository.upsertAndActivate({ ...target, isActive: true });
    const activeRoutines = await RoutineRepository.setPlanRoutinesActive(planId);

    const snapshot = await SettingsRepository.getJSON<StoredPlanScheduleSnapshot | null>(
      `${PLAN_SCHEDULE_PREFIX}${planId}`,
      null
    );

    const nextCycle =
      snapshot && Array.isArray(snapshot.cycle) && snapshot.cycle.length > 0
        ? snapshot.cycle
        : activeRoutines.filter((r) => r.planId === planId).map((r) => r.id);
    const nextWeekly = snapshot?.weeklySchedule ?? null;
    const nextDeloads = Array.isArray(snapshot?.deloads) ? snapshot.deloads : [];

    await SettingsRepository.set(SETTINGS_KEYS.ACTIVE_PLAN_ID, planId);
    await SettingsRepository.setJSON(SETTINGS_KEYS.CYCLE, nextCycle);
    await SettingsRepository.setJSON(SETTINGS_KEYS.DELOADS, nextDeloads);

    let nextPointer = 0;
    if (hasWeeklySchedule(nextWeekly)) {
      await SettingsRepository.setJSON(SETTINGS_KEYS.WEEKLY_SCHEDULE, nextWeekly);
      const todaySlot = nextWeekly[getWeekdayKey(getTodayDateString())];
      const alignedIdx = todaySlot ? nextCycle.indexOf(todaySlot) : nextCycle.indexOf('rest');
      nextPointer = alignedIdx >= 0 ? alignedIdx : 0;
    } else {
      await SettingsRepository.remove(SETTINGS_KEYS.WEEKLY_SCHEDULE);
    }

    await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(nextPointer));
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_MANUAL_OVERRIDE_DATE);
    await SettingsRepository.remove(SETTINGS_KEYS.DATE_OVERRIDES);

    syncNotifsAndWidgets();
  },
};
