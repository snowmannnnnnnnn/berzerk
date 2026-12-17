import { DeloadWindow, RestRules, Routine } from '../../types';
import { SettingsRepository } from './settingsRepository';
import { RoutineRepository } from './routineRepository';
import { WorkoutLogRepository } from './workoutLogRepository';
import { DEFAULT_REST_RULES } from '../../utils/restRules';
import { addDays, getTodayDateString, isDateInRange } from '../../utils/dateUtils';
import {
  computeShiftOverrides,
  DateOverrides,
  getWeekdayKey,
  hasWeeklySchedule,
  resolveEffectiveSlotForDate,
  ShiftScheduleResult,
} from '../../utils/scheduleProjection';
import { WeeklySchedule } from '../../plan/planTypes';

export const PLAN_SCHEDULE_PREFIX = 'plan.schedule.';

export interface StoredPlanScheduleSnapshot {
  cycle: string[];
  weeklySchedule: WeeklySchedule | null;
  deloads: DeloadWindow[];
}

export const SETTINGS_KEYS = {
  ACTIVE_PLAN_ID: 'activePlanId',
  CYCLE: 'cycle',
  CYCLE_POINTER: 'cycle.pointer',
  CYCLE_REST_SHOWN_ON: 'cycle.restShownOn',
  WEEKLY_SCHEDULE: 'weeklySchedule',
  CYCLE_MANUAL_OVERRIDE_DATE: 'cycle.manualOverrideDate',
  DATE_OVERRIDES: 'schedule.dateOverrides',
  REST_RULES: 'restRules',
  DELOADS: 'deloads',
  NOTIF_ENABLED: 'notifications.enabled',
  NOTIF_HOUR: 'notifications.hour',
  NOTIF_MINUTE: 'notifications.minute',
  NOTIF_SCHEDULED_ID: 'notifications.scheduledId',
};

export type NextUpResult =
  | { kind: 'workout'; routine: Routine; pointer: number }
  | { kind: 'rest'; pointer: number; nextWorkoutAfterRest: Routine | null }
  | null;

const notifySync = () => {
  try {
    const mod = require('../../utils/notifications') as typeof import('../../utils/notifications');
    mod.syncDailyWorkoutNotification().catch(() => {});
  } catch {
    // ignore in non-RN test environments
  }
  try {
    const widgetMod = require('../../widgets/syncWidgets') as typeof import('../../widgets/syncWidgets');
    widgetMod.syncBerzerkWidgets().catch(() => {});
  } catch {
    // ignore in non-RN test environments
  }
};

export const CycleRepository = {
  getCycle: async (): Promise<string[]> => {
    return SettingsRepository.getJSON<string[]>(SETTINGS_KEYS.CYCLE, []);
  },

  getWeeklySchedule: async (): Promise<WeeklySchedule | null> => {
    return SettingsRepository.getJSON<WeeklySchedule | null>(SETTINGS_KEYS.WEEKLY_SCHEDULE, null);
  },

  getDateOverrides: async (): Promise<DateOverrides> => {
    const raw = await SettingsRepository.getJSON<DateOverrides>(SETTINGS_KEYS.DATE_OVERRIDES, {});
    if (!raw || typeof raw !== 'object') return {};
    return raw;
  },

  hasActiveDateOverrides: async (): Promise<boolean> => {
    const todayStr = getTodayDateString();
    const overrides = await CycleRepository.getDateOverrides();
    return Object.keys(overrides).some((d) => d >= todayStr);
  },

  previewScheduleShift: async (direction: 'push' | 'pull'): Promise<ShiftScheduleResult | null> => {
    const todayStr = getTodayDateString();
    const yesterdayStr = addDays(todayStr, -1);
    const [cycle, pointer, weeklySchedule, currentOverrides, routines, yesterdayLogs] =
      await Promise.all([
        CycleRepository.getCycle(),
        CycleRepository.getPointer(),
        CycleRepository.getWeeklySchedule(),
        CycleRepository.getDateOverrides(),
        RoutineRepository.getAll(false),
        WorkoutLogRepository.getLogsForDate(yesterdayStr),
      ]);

    if (cycle.length === 0 && !hasWeeklySchedule(weeklySchedule)) return null;

    const yesterdaySlot = resolveEffectiveSlotForDate({
      targetDate: yesterdayStr,
      todayStr,
      cycle,
      pointer,
      weeklySchedule,
      dateOverrides: currentOverrides,
    });
    const hadMissedYesterday =
      yesterdayLogs.length === 0 && Boolean(yesterdaySlot) && yesterdaySlot !== 'rest';

    const routineNameById = new Map(routines.map((r) => [r.id, r.name]));
    return computeShiftOverrides({
      direction,
      todayStr,
      hadMissedYesterday,
      yesterdaySlot,
      currentOverrides,
      weeklySchedule,
      cycle,
      pointer,
      routineNameById,
    });
  },

  shiftScheduleForwardOneDay: async (): Promise<ShiftScheduleResult | null> => {
    const result = await CycleRepository.previewScheduleShift('push');
    if (!result) return null;
    await SettingsRepository.setJSON(SETTINGS_KEYS.DATE_OVERRIDES, result.nextOverrides);
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_MANUAL_OVERRIDE_DATE);
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
    notifySync();
    return result;
  },

  pullScheduleBackOneDay: async (): Promise<ShiftScheduleResult | null> => {
    const result = await CycleRepository.previewScheduleShift('pull');
    if (!result) return null;
    await SettingsRepository.setJSON(SETTINGS_KEYS.DATE_OVERRIDES, result.nextOverrides);
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_MANUAL_OVERRIDE_DATE);
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
    notifySync();
    return result;
  },

  resetScheduleOverrides: async (): Promise<void> => {
    await SettingsRepository.remove(SETTINGS_KEYS.DATE_OVERRIDES);
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_MANUAL_OVERRIDE_DATE);
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
    notifySync();
  },

  getPointer: async (): Promise<number> => {
    const raw = await SettingsRepository.get(SETTINGS_KEYS.CYCLE_POINTER);
    const n = raw ? parseInt(raw, 10) : 0;
    return Number.isNaN(n) || n < 0 ? 0 : n;
  },

  setPointer: async (index: number): Promise<void> => {
    const cycle = await CycleRepository.getCycle();
    const safeIdx = cycle.length > 0 ? ((index % cycle.length) + cycle.length) % cycle.length : 0;
    await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(safeIdx));
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
    const todayStr = getTodayDateString();
    const weeklySchedule = await CycleRepository.getWeeklySchedule();
    const overrides = await CycleRepository.getDateOverrides();
    if (hasWeeklySchedule(weeklySchedule) || Object.keys(overrides).some((d) => d >= todayStr)) {
      if (cycle[safeIdx]) {
        overrides[todayStr] = cycle[safeIdx];
        await SettingsRepository.setJSON(SETTINGS_KEYS.DATE_OVERRIDES, overrides);
      }
      await SettingsRepository.set(SETTINGS_KEYS.CYCLE_MANUAL_OVERRIDE_DATE, todayStr);
    }
    notifySync();
  },

  getRestRules: async (): Promise<RestRules> => {
    return SettingsRepository.getJSON<RestRules>(SETTINGS_KEYS.REST_RULES, DEFAULT_REST_RULES);
  },

  getDeloads: async (): Promise<DeloadWindow[]> => {
    return SettingsRepository.getJSON<DeloadWindow[]>(SETTINGS_KEYS.DELOADS, []);
  },

  getActiveDeload: async (dateStr?: string): Promise<DeloadWindow | null> => {
    const target = dateStr || getTodayDateString();
    const deloads = await CycleRepository.getDeloads();
    return deloads.find((d) => isDateInRange(target, d.from, d.to)) || null;
  },

  getNextUp: async (): Promise<NextUpResult> => {
    const cycle = await CycleRepository.getCycle();
    const weeklySchedule = await CycleRepository.getWeeklySchedule();
    if (cycle.length === 0 && !hasWeeklySchedule(weeklySchedule)) return null;

    let pointer = cycle.length > 0 ? (await CycleRepository.getPointer()) % cycle.length : 0;
    const todayStr = getTodayDateString();
    const routines = await RoutineRepository.getAll(false);
    const routineMap = new Map(routines.map((r) => [r.id, r]));
    const dateOverrides = await CycleRepository.getDateOverrides();

    // Date-specific Smart Schedule Shift overrides take top precedence
    const overrideTodaySlot = dateOverrides[todayStr];
    if (overrideTodaySlot) {
      if (overrideTodaySlot === 'rest') {
        let nextWorkoutAfterRest: Routine | null = null;
        for (let d = 1; d <= 7; d++) {
          const nextSlot = resolveEffectiveSlotForDate({
            targetDate: addDays(todayStr, d),
            todayStr,
            cycle,
            pointer,
            weeklySchedule,
            dateOverrides,
          });
          if (nextSlot && nextSlot !== 'rest' && routineMap.has(nextSlot)) {
            nextWorkoutAfterRest = routineMap.get(nextSlot) || null;
            break;
          }
        }
        const restIdx = Math.max(0, cycle.indexOf('rest'));
        return { kind: 'rest', pointer: restIdx, nextWorkoutAfterRest };
      }

      const overrideRoutine = routineMap.get(overrideTodaySlot);
      if (overrideRoutine) {
        const idx = Math.max(0, cycle.indexOf(overrideTodaySlot));
        if (idx !== pointer) {
          await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(idx));
        }
        return { kind: 'workout', routine: overrideRoutine, pointer: idx };
      }
    }

    // Weekday-pinned mode takes precedence unless user manually picked a slot today
    const overrideDate = await SettingsRepository.get(SETTINGS_KEYS.CYCLE_MANUAL_OVERRIDE_DATE);
    if (hasWeeklySchedule(weeklySchedule) && overrideDate !== todayStr) {
      const todaySlot = weeklySchedule[getWeekdayKey(todayStr)];
      if (!todaySlot || todaySlot === 'rest') {
        let nextWorkoutAfterRest: Routine | null = null;
        for (let d = 1; d <= 7; d++) {
          const nextSlot = resolveEffectiveSlotForDate({
            targetDate: addDays(todayStr, d),
            todayStr,
            cycle,
            pointer,
            weeklySchedule,
            dateOverrides,
          });
          if (nextSlot && nextSlot !== 'rest' && routineMap.has(nextSlot)) {
            nextWorkoutAfterRest = routineMap.get(nextSlot) || null;
            break;
          }
        }
        const restIdx = Math.max(0, cycle.indexOf('rest'));
        return { kind: 'rest', pointer: restIdx, nextWorkoutAfterRest };
      }

      const routine = routineMap.get(todaySlot);
      if (routine) {
        const idx = Math.max(0, cycle.indexOf(todaySlot));
        if (idx !== pointer) {
          await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(idx));
        }
        return { kind: 'workout', routine, pointer: idx };
      }
    }

    if (cycle.length === 0) return null;

    // Auto-advance past a rest slot once the calendar day it was shown on has ended
    if (cycle[pointer] === 'rest') {
      const shownOn = await SettingsRepository.get(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
      if (!shownOn) {
        await SettingsRepository.set(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON, todayStr);
      } else if (shownOn < todayStr) {
        pointer = (pointer + 1) % cycle.length;
        await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(pointer));
        await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
      }
    }

    // Resolve slot (skip archived/deleted IDs if any)
    for (let offset = 0; offset < cycle.length; offset++) {
      const idx = (pointer + offset) % cycle.length;
      const slot = cycle[idx];

      if (slot === 'rest') {
        if (offset > 0) {
          await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(idx));
          await SettingsRepository.set(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON, todayStr);
        }
        let nextWorkoutAfterRest: Routine | null = null;
        for (let j = 1; j < cycle.length; j++) {
          const nextSlot = cycle[(idx + j) % cycle.length];
          if (nextSlot !== 'rest' && routineMap.has(nextSlot)) {
            nextWorkoutAfterRest = routineMap.get(nextSlot) || null;
            break;
          }
        }
        return { kind: 'rest', pointer: idx, nextWorkoutAfterRest };
      }

      const routine = routineMap.get(slot);
      if (routine) {
        if (offset > 0) {
          await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(idx));
        }
        return { kind: 'workout', routine, pointer: idx };
      }
    }

    return null;
  },

  advanceIfNextUp: async (routineId?: string): Promise<boolean> => {
    if (!routineId) return false;
    const cycle = await CycleRepository.getCycle();
    if (cycle.length === 0) return false;

    const current = await CycleRepository.getNextUp();
    if (!current || current.kind !== 'workout' || current.routine.id !== routineId) {
      return false;
    }

    const nextPtr = (current.pointer + 1) % cycle.length;
    await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(nextPtr));
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_MANUAL_OVERRIDE_DATE);

    // If the newly reached slot is rest, mark today as restShownOn so tomorrow advances past it
    if (cycle[nextPtr] === 'rest') {
      await SettingsRepository.set(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON, getTodayDateString());
    }

    notifySync();
    return true;
  },

  rewindAfterDeletingLog: async (routineId?: string): Promise<void> => {
    if (!routineId) {
      notifySync();
      return;
    }

    const weeklySchedule = await CycleRepository.getWeeklySchedule();
    const cycle = await CycleRepository.getCycle();

    if (!hasWeeklySchedule(weeklySchedule) && cycle.length > 0) {
      const ptr = (await CycleRepository.getPointer()) % cycle.length;
      const prevIdx = (ptr - 1 + cycle.length) % cycle.length;
      const prev2Idx = (ptr - 2 + cycle.length) % cycle.length;

      if (cycle[prevIdx] === routineId) {
        await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(prevIdx));
        await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
      } else if (cycle[prevIdx] === 'rest' && cycle[prev2Idx] === routineId) {
        await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(prev2Idx));
        await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
      }
    }

    notifySync();
  },

  skipRest: async (): Promise<void> => {
    const cycle = await CycleRepository.getCycle();
    const weeklySchedule = await CycleRepository.getWeeklySchedule();
    if (cycle.length === 0 && !hasWeeklySchedule(weeklySchedule)) return;

    const current = await CycleRepository.getNextUp();
    if (!current || current.kind !== 'rest') return;

    const todayStr = getTodayDateString();
    const overrides = await CycleRepository.getDateOverrides();
    if (overrides[todayStr] === 'rest' || hasWeeklySchedule(weeklySchedule)) {
      if (current.nextWorkoutAfterRest) {
        overrides[todayStr] = current.nextWorkoutAfterRest.id;
        await SettingsRepository.setJSON(SETTINGS_KEYS.DATE_OVERRIDES, overrides);
        const idx = cycle.indexOf(current.nextWorkoutAfterRest.id);
        if (idx >= 0) {
          await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(idx));
        }
        await SettingsRepository.set(SETTINGS_KEYS.CYCLE_MANUAL_OVERRIDE_DATE, todayStr);
        await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
        notifySync();
        return;
      }
    }

    if (cycle.length === 0) return;
    const nextPtr = (current.pointer + 1) % cycle.length;
    await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(nextPtr));
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
    if (hasWeeklySchedule(weeklySchedule)) {
      await SettingsRepository.set(SETTINGS_KEYS.CYCLE_MANUAL_OVERRIDE_DATE, todayStr);
    }
    notifySync();
  },

  getOrderedCycleRoutines: async (): Promise<Routine[]> => {
    const cycle = await CycleRepository.getCycle();
    const all = await RoutineRepository.getAll(false);
    const byId = new Map(all.map((r) => [r.id, r]));

    const ordered: Routine[] = [];
    const seen = new Set<string>();
    for (const slot of cycle) {
      if (slot !== 'rest' && byId.has(slot) && !seen.has(slot)) {
        ordered.push(byId.get(slot)!);
        seen.add(slot);
      }
    }
    for (const r of all) {
      if (!seen.has(r.id)) {
        ordered.push(r);
      }
    }
    return ordered;
  },

  savePlanSchedule: async (params: {
    planId?: string;
    cycle: string[];
    weeklySchedule: WeeklySchedule | null;
    deloads: DeloadWindow[];
  }): Promise<void> => {
    const { planId, cycle, weeklySchedule, deloads } = params;
    await SettingsRepository.setJSON(SETTINGS_KEYS.CYCLE, cycle);
    await SettingsRepository.setJSON(SETTINGS_KEYS.DELOADS, deloads);

    const hasWeekly = hasWeeklySchedule(weeklySchedule);
    if (hasWeekly && weeklySchedule) {
      await SettingsRepository.setJSON(SETTINGS_KEYS.WEEKLY_SCHEDULE, weeklySchedule);
    } else {
      await SettingsRepository.remove(SETTINGS_KEYS.WEEKLY_SCHEDULE);
    }

    if (planId) {
      const snapshot: StoredPlanScheduleSnapshot = {
        cycle,
        weeklySchedule: hasWeekly ? weeklySchedule : null,
        deloads,
      };
      await SettingsRepository.setJSON(`${PLAN_SCHEDULE_PREFIX}${planId}`, snapshot);
    }

    let nextPointer = 0;
    if (hasWeekly && weeklySchedule) {
      const todaySlot = weeklySchedule[getWeekdayKey(getTodayDateString())];
      const alignedIdx = todaySlot ? cycle.indexOf(todaySlot) : cycle.indexOf('rest');
      nextPointer = alignedIdx >= 0 ? alignedIdx : 0;
    } else if (cycle.length > 0) {
      const currentPtr = await CycleRepository.getPointer();
      nextPointer = currentPtr % cycle.length;
    }

    await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(nextPointer));
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
    await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_MANUAL_OVERRIDE_DATE);
    await SettingsRepository.remove(SETTINGS_KEYS.DATE_OVERRIDES);
    notifySync();
  },

  appendRoutineToCycle: async (routineId: string): Promise<void> => {
    const cycle = await CycleRepository.getCycle();
    if (cycle.includes(routineId)) return;

    const nextCycle = [...cycle, routineId];
    await SettingsRepository.setJSON(SETTINGS_KEYS.CYCLE, nextCycle);

    const activePlanId = await SettingsRepository.get(SETTINGS_KEYS.ACTIVE_PLAN_ID);
    if (activePlanId) {
      const weeklySchedule = await CycleRepository.getWeeklySchedule();
      const deloads = await CycleRepository.getDeloads();
      const snapshot: StoredPlanScheduleSnapshot = {
        cycle: nextCycle,
        weeklySchedule: hasWeeklySchedule(weeklySchedule) ? weeklySchedule : null,
        deloads,
      };
      await SettingsRepository.setJSON(`${PLAN_SCHEDULE_PREFIX}${activePlanId}`, snapshot);
    }

    notifySync();
  },
};
