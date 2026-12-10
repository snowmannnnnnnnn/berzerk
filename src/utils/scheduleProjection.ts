import { Routine } from '../types';
import { WeekdayKey, WeeklySchedule } from '../plan/planTypes';
import { addDays, parseLocalDate } from './dateUtils';

export type ProjectedScheduleSlot =
  | { kind: 'workout'; routine: Routine; cycleIndex: number }
  | { kind: 'rest'; cycleIndex: number };

export type DateOverrides = Record<string, string>; // YYYY-MM-DD -> routineId | 'rest'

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
  dateOverrides?: DateOverrides | null;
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
    dateOverrides,
  } = params;

  const anchorDate = getProjectionAnchorDate(todayStr, hasCompletedToday);
  if (targetDate < anchorDate) return null;
  if (endDate && targetDate > endDate) return null;

  // Date-specific Smart Schedule Shift overrides take top priority
  const overrideSlot = dateOverrides?.[targetDate];
  if (overrideSlot) {
    if (overrideSlot === 'rest') {
      return { kind: 'rest', cycleIndex: Math.max(0, cycle.indexOf('rest')) };
    }
    const overrideRoutine = routineMap.get(overrideSlot);
    if (overrideRoutine) {
      return {
        kind: 'workout',
        routine: overrideRoutine,
        cycleIndex: Math.max(0, cycle.indexOf(overrideSlot)),
      };
    }
  }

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

export function resolveUnshiftedSlotForDate(params: {
  targetDate: string;
  todayStr: string;
  cycle: string[];
  pointer: number;
  weeklySchedule?: WeeklySchedule | null;
}): string {
  const { targetDate, todayStr, cycle, pointer, weeklySchedule } = params;
  if (hasWeeklySchedule(weeklySchedule)) {
    return weeklySchedule[getWeekdayKey(targetDate)] || 'rest';
  }
  if (cycle.length === 0) return 'rest';
  const offset = diffCalendarDays(todayStr, targetDate);
  const idx = (((pointer + offset) % cycle.length) + cycle.length) % cycle.length;
  return cycle[idx] || 'rest';
}

export function resolveEffectiveSlotForDate(params: {
  targetDate: string;
  todayStr: string;
  cycle: string[];
  pointer: number;
  weeklySchedule?: WeeklySchedule | null;
  dateOverrides?: DateOverrides | null;
}): string {
  const override = params.dateOverrides?.[params.targetDate];
  if (override) return override;
  return resolveUnshiftedSlotForDate(params);
}

export interface ShiftScheduleResult {
  nextOverrides: DateOverrides;
  todaySlot: string;
  tomorrowSlot: string;
  absorbedDate: string;
  usedMissedYesterday: boolean;
  summary: string;
}

/**
 * Computes date-specific schedule overrides for Smart Schedule Shift:
 * - `push` (+1 Day): If yesterday had a missed scheduled workout, pulls it onto today
 *   and pushes subsequent lifts +1 day into the next rest day. Otherwise gives today
 *   an unplanned rest day and pushes today's + subsequent lifts +1 day into the next rest day.
 * - `pull` (-1 Day): Pulls tomorrow's workout into today and shifts upcoming lifts -1 day,
 *   opening a rest day before the next rest boundary so the following week stays aligned.
 */
export function computeShiftOverrides(params: {
  direction: 'push' | 'pull';
  todayStr: string;
  hadMissedYesterday: boolean;
  yesterdaySlot: string | null;
  currentOverrides: DateOverrides;
  weeklySchedule?: WeeklySchedule | null;
  cycle: string[];
  pointer: number;
  routineNameById: Map<string, string>;
}): ShiftScheduleResult {
  const {
    direction,
    todayStr,
    hadMissedYesterday,
    yesterdaySlot,
    currentOverrides,
    weeklySchedule,
    cycle,
    pointer,
    routineNameById,
  } = params;

  const pruneCutoff = addDays(todayStr, -14);
  const nextOverrides: DateOverrides = {};
  for (const [dateKey, slotVal] of Object.entries(currentOverrides)) {
    if (dateKey >= pruneCutoff) {
      nextOverrides[dateKey] = slotVal;
    }
  }

  const getSlotAt = (offset: number): string =>
    resolveEffectiveSlotForDate({
      targetDate: addDays(todayStr, offset),
      todayStr,
      cycle,
      pointer,
      weeklySchedule,
      dateOverrides: nextOverrides,
    });

  const labelFor = (slot: string): string =>
    slot === 'rest' ? 'Rest Day' : routineNameById.get(slot) || slot;

  // Look ahead 7 days (offsets 0..6)
  const slots: string[] = Array.from({ length: 7 }, (_, i) => getSlotAt(i));

  let windowEnd = 6;
  let usedMissedYesterday = false;
  const updated: string[] = [...slots];

  if (direction === 'push') {
    for (let i = 1; i <= 6; i++) {
      if (slots[i] === 'rest') {
        windowEnd = i;
        break;
      }
    }

    const canCatchUpYesterday =
      hadMissedYesterday &&
      Boolean(yesterdaySlot) &&
      yesterdaySlot !== 'rest' &&
      slots[0] !== yesterdaySlot;

    if (canCatchUpYesterday && yesterdaySlot) {
      usedMissedYesterday = true;
      updated[0] = yesterdaySlot;
      for (let i = 1; i <= windowEnd; i++) {
        updated[i] = slots[i - 1];
      }
    } else {
      updated[0] = 'rest';
      for (let i = 1; i <= windowEnd; i++) {
        updated[i] = slots[i - 1];
      }
    }

    for (let i = 0; i <= windowEnd; i++) {
      const d = addDays(todayStr, i);
      nextOverrides[d] = updated[i];
    }
  } else {
    // direction === 'pull' (-1 day)
    // Find first rest boundary at offset >= 2 (if tomorrow itself is rest, pull across it)
    const startScan = slots[1] === 'rest' ? 2 : 1;
    for (let i = startScan; i <= 6; i++) {
      if (slots[i] === 'rest') {
        windowEnd = i;
        break;
      }
    }

    for (let i = 0; i < windowEnd; i++) {
      updated[i] = slots[i + 1];
    }
    updated[windowEnd] = 'rest';

    for (let i = 0; i <= windowEnd; i++) {
      const d = addDays(todayStr, i);
      nextOverrides[d] = updated[i];
    }
  }

  // If weeklySchedule is active, prune any future overrides that now exactly match the base weekday
  if (hasWeeklySchedule(weeklySchedule)) {
    for (let i = 0; i <= windowEnd; i++) {
      const d = addDays(todayStr, i);
      const baseSlot = weeklySchedule[getWeekdayKey(d)] || 'rest';
      if (nextOverrides[d] === baseSlot) {
        delete nextOverrides[d];
      }
    }
  }

  const todaySlot = updated[0];
  const tomorrowSlot = updated[1];
  const absorbedDate = addDays(todayStr, windowEnd);

  const summary = usedMissedYesterday
    ? `Today → ${labelFor(todaySlot)} (missed) · Tomorrow → ${labelFor(tomorrowSlot)}`
    : `Today → ${labelFor(todaySlot)} · Tomorrow → ${labelFor(tomorrowSlot)}`;

  return {
    nextOverrides,
    todaySlot,
    tomorrowSlot,
    absorbedDate,
    usedMissedYesterday,
    summary,
  };
}
