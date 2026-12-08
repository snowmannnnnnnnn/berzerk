import { Routine } from '../types';
import { WeekdayKey, WeeklySchedule } from '../plan/planTypes';
import { addDays, parseLocalDate } from './dateUtils';

export type ProjectedScheduleSlot =
  | { kind: 'workout'; routine: Routine; cycleIndex: number }
  | { kind: 'rest'; cycleIndex: number };

export const WEEKDAY_ORDER: WeekdayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const JS_DAY_TO_KEY: WeekdayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function getWeekdayKey(dateStr: string): WeekdayKey {
  const dt = parseLocalDate(dateStr);
  return JS_DAY_TO_KEY[dt.getDay()];
}

export function hasWeeklySchedule(ws?: WeeklySchedule | null): ws is WeeklySchedule {
  return Boolean(ws && Object.keys(ws).length > 0);
}

export function getRoutineWeekdaysMap(ws?: WeeklySchedule | null): Map<string, string[]> {
  const map = new Map<string, string[]>();
  if (!hasWeeklySchedule(ws)) return map;

  for (const key of WEEKDAY_ORDER) {
    const routineId = ws[key];
    if (!routineId || routineId === 'rest') continue;
    const list = map.get(routineId) || [];
    list.push(key.toUpperCase());
    map.set(routineId, list);
  }
  return map;
}

/**
 * Computes exact whole calendar days between two YYYY-MM-DD local dates
 * without DST hour-shift drift.
 */
export function diffCalendarDays(fromDateStr: string, toDateStr: string): number {
  const from = parseLocalDate(fromDateStr);
  const to = parseLocalDate(toDateStr);
  const fromUtc = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const toUtc = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((toUtc - fromUtc) / (1000 * 60 * 60 * 24));
}

export function getProjectionAnchorDate(todayStr: string, hasCompletedToday: boolean): string {
  return hasCompletedToday ? addDays(todayStr, 1) : todayStr;
}

export function projectScheduleForDate(params: {
  targetDate: string;
  todayStr: string;
  hasCompletedToday: boolean;
  cycle: string[];
  pointer: number;
  routineMap: Map<string, Routine>;
  endDate?: string;
  weeklySchedule?: WeeklySchedule | null;
}): ProjectedScheduleSlot | null {
  const {
    targetDate,
    todayStr,
    hasCompletedToday,
    cycle,
    pointer,
    routineMap,
    endDate,
    weeklySchedule,
  } = params;

  const anchorDate = getProjectionAnchorDate(todayStr, hasCompletedToday);
  if (targetDate < anchorDate) return null;
  if (endDate && targetDate > endDate) return null;

  if (hasWeeklySchedule(weeklySchedule)) {
    const slot = weeklySchedule[getWeekdayKey(targetDate)];
    if (!slot || slot === 'rest') {
      return { kind: 'rest', cycleIndex: Math.max(0, cycle.indexOf('rest')) };
    }
    const routine = routineMap.get(slot);
    if (!routine) return null;
    return { kind: 'workout', routine, cycleIndex: Math.max(0, cycle.indexOf(slot)) };
  }

  if (cycle.length === 0) return null;

  const offset = diffCalendarDays(anchorDate, targetDate);
  if (offset < 0) return null;

  const idx = (((pointer + offset) % cycle.length) + cycle.length) % cycle.length;
  const slot = cycle[idx];

  if (slot === 'rest') {
    return { kind: 'rest', cycleIndex: idx };
  }

  const routine = routineMap.get(slot);
  if (!routine) return null;

  return { kind: 'workout', routine, cycleIndex: idx };
}
