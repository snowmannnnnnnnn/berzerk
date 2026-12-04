import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';
import { CalendarSchedule, Routine } from '../../types';
import { RoutineRepository } from './routineRepository';

export const CalendarRepository = {
  getMonthSchedules: async (year: number, month: number): Promise<CalendarSchedule[]> => {
    const monthStr = String(month).padStart(2, '0');
    const prefix = `${year}-${monthStr}`;

    const routines = await RoutineRepository.getAll();
    const routineMap = new Map(routines.map((r) => [r.id, r]));

    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SCHEDULES);
      const schedules: CalendarSchedule[] = json ? JSON.parse(json) : [];
      return schedules
        .filter((s) => s.dateString.startsWith(prefix))
        .map((s) => ({
          ...s,
          routine: s.routineId ? routineMap.get(s.routineId) : undefined,
        }));
    }

    const db = getDB();
    if (!db) return [];

    const rows = db.getAllSync<CalendarSchedule>(
      `SELECT * FROM calendar_schedules WHERE dateString LIKE ? ORDER BY dateString ASC;`,
      [`${prefix}%`]
    );

    return rows.map((s) => ({
      ...s,
      isCompleted: Boolean(s.isCompleted),
      routine: s.routineId ? routineMap.get(s.routineId) : undefined,
    }));
  },

  getScheduleForDate: async (dateString: string): Promise<CalendarSchedule | null> => {
    const routines = await RoutineRepository.getAll();
    const routineMap = new Map(routines.map((r) => [r.id, r]));

    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SCHEDULES);
      const schedules: CalendarSchedule[] = json ? JSON.parse(json) : [];
      const found = schedules.find((s) => s.dateString === dateString);
      if (!found) return null;
      return {
        ...found,
        routine: found.routineId ? routineMap.get(found.routineId) : undefined,
      };
    }

    const db = getDB();
    if (!db) return null;

    const row = db.getFirstSync<CalendarSchedule>(
      `SELECT * FROM calendar_schedules WHERE dateString = ?;`,
      [dateString]
    );

    if (!row) return null;
    return {
      ...row,
      isCompleted: Boolean(row.isCompleted),
      routine: row.routineId ? routineMap.get(row.routineId) : undefined,
    };
  },

  assignRoutineToDate: async (dateString: string, routineId?: string, customTitle?: string): Promise<CalendarSchedule> => {
    const id = `sched_${dateString}`;
    const schedule: CalendarSchedule = {
      id,
      dateString,
      routineId: routineId || undefined,
      customTitle: customTitle || undefined,
      isCompleted: false,
    };

    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SCHEDULES);
      let schedules: CalendarSchedule[] = json ? JSON.parse(json) : [];
      schedules = schedules.filter((s) => s.dateString !== dateString);
      if (routineId || customTitle) {
        schedules.push(schedule);
      }
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.SCHEDULES, JSON.stringify(schedules));
      return schedule;
    }

    const db = getDB();
    if (db) {
      if (!routineId && !customTitle) {
        db.runSync(`DELETE FROM calendar_schedules WHERE dateString = ?;`, [dateString]);
      } else {
        db.runSync(
          `INSERT OR REPLACE INTO calendar_schedules (id, dateString, routineId, customTitle, isCompleted)
           VALUES (?, ?, ?, ?, ?);`,
          [id, dateString, routineId || null, customTitle || null, 0]
        );
      }
    }

    return schedule;
  },

  markCompleted: async (dateString: string, workoutLogId: string): Promise<void> => {
    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SCHEDULES);
      const schedules: CalendarSchedule[] = json ? JSON.parse(json) : [];
      const found = schedules.find((s) => s.dateString === dateString);
      if (found) {
        found.isCompleted = true;
        found.workoutLogId = workoutLogId;
        await AsyncStorage.setItem(WEB_STORAGE_KEYS.SCHEDULES, JSON.stringify(schedules));
      }
      return;
    }

    const db = getDB();
    if (db) {
      db.runSync(
        `UPDATE calendar_schedules SET isCompleted = 1, workoutLogId = ? WHERE dateString = ?;`,
        [workoutLogId, dateString]
      );
    }
  },

  generateMonthPlan: async (year: number, month: number, routineIdsInOrder: string[], daysOfWeek: number[]): Promise<void> => {
    // daysOfWeek: 0 = Sun, 1 = Mon, 2 = Tue, 3 = Wed, 4 = Thu, 5 = Fri, 6 = Sat
    if (routineIdsInOrder.length === 0 || daysOfWeek.length === 0) return;

    const daysInMonth = new Date(year, month, 0).getDate();
    let routineIndex = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(year, month - 1, day);
      const dayOfWeek = dateObj.getDay();

      if (daysOfWeek.includes(dayOfWeek)) {
        const dateString = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const selectedRoutineId = routineIdsInOrder[routineIndex % routineIdsInOrder.length];
        await CalendarRepository.assignRoutineToDate(dateString, selectedRoutineId);
        routineIndex++;
      }
    }
  },
};
