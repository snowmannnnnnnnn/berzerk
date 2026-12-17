import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';
import type { LocalSQLiteDatabase } from '../sqliteClient';
import { WorkoutLog, SetLog } from '../../types';
import { addDays, getTodayDateString, getWeekDates, toLocalDateString } from '../../utils/dateUtils';
import { getGroupName, getGroupStyle } from '../../utils/workoutGroups';
import { calculate1RM, calculateSetVolume } from '../../utils/prCalculator';

export interface VolumeGroupItem {
  group: string;
  volume: number;
  color: string;
  percentage: number;
}

export interface VolumeStats {
  allTimeVolume: number;
  totalWorkouts: number;
  thisWeekVolume: number;
  lastWeekVolume: number;
  weekDeltaPercent: number | null;
  thisMonthVolume: number;
  weeklyTrend: { date: string; value: number }[];
  volumeByGroup: VolumeGroupItem[];
}

export interface ExerciseSessionSetItem {
  setNumber: number;
  weight: number;
  reps: number;
  estimatedOneRepMax: number;
  isPr: boolean;
}

export interface ExerciseSessionHistoryItem {
  workoutLogId: string;
  workoutName: string;
  date: string;
  startTime: string;
  sets: ExerciseSessionSetItem[];
  bestWeight: number;
  best1RM: number;
  hasPr: boolean;
}

export function formatSessionSetsLine(
  sets: { weight: number; reps: number }[]
): string {
  return sets
    .map((s) => (s.weight > 0 ? `${Number(s.weight)}×${s.reps}` : `BW×${s.reps}`))
    .join(', ');
}

const normalizeSetRow = (s: SetLog): SetLog => ({
  ...s,
  isCompleted: Boolean(s.isCompleted),
  isPr: Boolean(s.isPr),
});

function attachSetsForLogs(db: LocalSQLiteDatabase, logs: WorkoutLog[]): WorkoutLog[] {
  if (logs.length === 0) return [];
  const setsByLogId = new Map<string, SetLog[]>();

  if (logs.length === 1) {
    const sets = db.getAllSync<SetLog>(
      `SELECT * FROM set_logs WHERE workoutLogId = ? ORDER BY setNumber ASC;`,
      [logs[0].id]
    );
    setsByLogId.set(logs[0].id, sets.map(normalizeSetRow));
  } else {
    const placeholders = logs.map(() => '?').join(', ');
    const sets = db.getAllSync<SetLog>(
      `SELECT * FROM set_logs WHERE workoutLogId IN (${placeholders}) ORDER BY setNumber ASC;`,
      logs.map((l) => l.id)
    );
    for (const s of sets) {
      const normalized = normalizeSetRow(s);
      const list = setsByLogId.get(normalized.workoutLogId);
      if (list) {
        list.push(normalized);
      } else {
        setsByLogId.set(normalized.workoutLogId, [normalized]);
      }
    }
  }

  return logs.map((log) => ({
    ...log,
    sets: setsByLogId.get(log.id) || [],
  }));
}

export const WorkoutLogRepository = {
  getAll: async (): Promise<WorkoutLog[]> => {
    if (Platform.OS === 'web') {
      const jsonLogs = await AsyncStorage.getItem(WEB_STORAGE_KEYS.WORKOUT_LOGS);
      const jsonSets = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SET_LOGS);
      const logs: WorkoutLog[] = jsonLogs ? JSON.parse(jsonLogs) : [];
      const sets: SetLog[] = jsonSets ? JSON.parse(jsonSets) : [];

      return logs.map((log) => ({
        ...log,
        sets: sets.filter((s) => s.workoutLogId === log.id),
      }));
    }

    const db = getDB();
    if (!db) return [];

    const logs = db.getAllSync<WorkoutLog>(`SELECT * FROM workout_logs ORDER BY startTime DESC;`);
    if (logs.length === 0) return [];

    const allSets = db.getAllSync<SetLog>(`SELECT * FROM set_logs ORDER BY setNumber ASC;`);
    const setsByLogId = new Map<string, SetLog[]>();
    for (const s of allSets) {
      const normalized = normalizeSetRow(s);
      const list = setsByLogId.get(normalized.workoutLogId);
      if (list) {
        list.push(normalized);
      } else {
        setsByLogId.set(normalized.workoutLogId, [normalized]);
      }
    }

    return logs.map((log) => ({
      ...log,
      sets: setsByLogId.get(log.id) || [],
    }));
  },

  getById: async (id: string): Promise<WorkoutLog | null> => {
    if (Platform.OS === 'web') {
      const all = await WorkoutLogRepository.getAll();
      return all.find((l) => l.id === id) || null;
    }

    const db = getDB();
    if (!db) return null;
    const log = db.getFirstSync<WorkoutLog>(`SELECT * FROM workout_logs WHERE id = ? LIMIT 1;`, [id]);
    if (!log) return null;
    return attachSetsForLogs(db, [log])[0] || null;
  },

  getLogsBetween: async (startDateStr: string, endDateStr: string): Promise<WorkoutLog[]> => {
    if (Platform.OS === 'web') {
      const all = await WorkoutLogRepository.getAll();
      return all.filter((log) => {
        const localDay = toLocalDateString(new Date(log.startTime));
        return localDay >= startDateStr && localDay <= endDateStr;
      });
    }

    const db = getDB();
    if (!db) return [];
    // Pad by +-1 day in UTC ISO string comparison to account for local timezone offsets safely,
    // then refine using exact local calendar dates.
    const paddedStart = addDays(startDateStr, -1);
    const paddedEnd = `${addDays(endDateStr, 1)}T23:59:59.999Z`;
    const candidateLogs = db.getAllSync<WorkoutLog>(
      `SELECT * FROM workout_logs WHERE startTime >= ? AND startTime <= ? ORDER BY startTime DESC;`,
      [paddedStart, paddedEnd]
    );
    const matched = candidateLogs.filter((log) => {
      const localDay = toLocalDateString(new Date(log.startTime));
      return localDay >= startDateStr && localDay <= endDateStr;
    });
    return attachSetsForLogs(db, matched);
  },

  getLogsForDate: async (dateStr: string): Promise<WorkoutLog[]> => {
    if (Platform.OS === 'web') {
      const all = await WorkoutLogRepository.getAll();
      return all.filter((log) => toLocalDateString(new Date(log.startTime)) === dateStr);
    }

    return WorkoutLogRepository.getLogsBetween(dateStr, dateStr);
  },

  getLastLogForRoutine: async (
    routineId: string,
    excludeLogId?: string
  ): Promise<WorkoutLog | null> => {
    if (!routineId) return null;

    if (Platform.OS === 'web') {
      const all = await WorkoutLogRepository.getAll();
      const sorted = [...all].sort((a, b) => b.startTime.localeCompare(a.startTime));
      return (
        sorted.find((log) => log.routineId === routineId && log.id !== excludeLogId) || null
      );
    }

    const db = getDB();
    if (!db) return null;
    const log = excludeLogId
      ? db.getFirstSync<WorkoutLog>(
          `SELECT * FROM workout_logs WHERE routineId = ? AND id != ? ORDER BY startTime DESC LIMIT 1;`,
          [routineId, excludeLogId]
        )
      : db.getFirstSync<WorkoutLog>(
          `SELECT * FROM workout_logs WHERE routineId = ? ORDER BY startTime DESC LIMIT 1;`,
          [routineId]
        );
    if (!log) return null;
    return attachSetsForLogs(db, [log])[0] || null;
  },

  save: async (
    workout: Omit<WorkoutLog, 'id' | 'sets'> & {
      id?: string;
      sets: Omit<SetLog, 'id' | 'workoutLogId'>[];
    }
  ): Promise<WorkoutLog> => {
    const id = workout.id || `wlog_${Date.now()}`;
    const populatedSets: SetLog[] = workout.sets.map((s, idx) => ({
      ...s,
      id: `slog_${id}_${idx}_${Date.now()}`,
      workoutLogId: id,
    }));

    const populatedWorkout: WorkoutLog = {
      ...workout,
      id,
      sets: populatedSets,
    };

    if (Platform.OS === 'web') {
      const allLogs = (await WorkoutLogRepository.getAll()).filter((l) => l.id !== id);
      const allSetsJson = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SET_LOGS);
      const existingSets: SetLog[] = allSetsJson ? JSON.parse(allSetsJson) : [];
      const filteredSets = existingSets.filter((s) => s.workoutLogId !== id);

      allLogs.unshift(populatedWorkout);
      const nextSets = [...populatedSets, ...filteredSets];

      await AsyncStorage.setItem(WEB_STORAGE_KEYS.WORKOUT_LOGS, JSON.stringify(allLogs));
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.SET_LOGS, JSON.stringify(nextSets));
      return populatedWorkout;
    }

    const db = getDB();
    if (db) {
      db.withTransactionSync(() => {
        db.runSync(`DELETE FROM set_logs WHERE workoutLogId = ?;`, [id]);
        db.runSync(
          `INSERT OR REPLACE INTO workout_logs (id, routineId, name, startTime, endTime, durationMinutes, totalVolume, totalSets, prCount, notes, rating)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            id,
            populatedWorkout.routineId || null,
            populatedWorkout.name,
            populatedWorkout.startTime,
            populatedWorkout.endTime || null,
            populatedWorkout.durationMinutes,
            populatedWorkout.totalVolume,
            populatedWorkout.totalSets,
            populatedWorkout.prCount,
            populatedWorkout.notes || null,
            populatedWorkout.rating || 5,
          ]
        );

        populatedSets.forEach((s) => {
          db.runSync(
            `INSERT INTO set_logs (id, workoutLogId, exerciseId, setNumber, setType, weight, reps, rpe, isCompleted, estimatedOneRepMax, isPr, prType)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [
              s.id,
              id,
              s.exerciseId,
              s.setNumber,
              s.setType,
              s.weight,
              s.reps,
              s.rpe || null,
              s.isCompleted ? 1 : 0,
              s.estimatedOneRepMax,
              s.isPr ? 1 : 0,
              s.prType || null,
            ]
          );
        });
      });
    }

    return populatedWorkout;
  },

  delete: async (id: string): Promise<void> => {
    if (Platform.OS === 'web') {
      const jsonLogs = await AsyncStorage.getItem(WEB_STORAGE_KEYS.WORKOUT_LOGS);
      const jsonSets = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SET_LOGS);
      const logs: WorkoutLog[] = jsonLogs ? JSON.parse(jsonLogs) : [];
      const sets: SetLog[] = jsonSets ? JSON.parse(jsonSets) : [];
      await AsyncStorage.setItem(
        WEB_STORAGE_KEYS.WORKOUT_LOGS,
        JSON.stringify(logs.filter((l) => l.id !== id))
      );
      await AsyncStorage.setItem(
        WEB_STORAGE_KEYS.SET_LOGS,
        JSON.stringify(sets.filter((s) => s.workoutLogId !== id))
      );
      return;
    }

    const db = getDB();
    if (db) {
      db.withTransactionSync(() => {
        db.runSync(`DELETE FROM set_logs WHERE workoutLogId = ?;`, [id]);
        db.runSync(`DELETE FROM workout_logs WHERE id = ?;`, [id]);
      });
    }
  },

  updateSets: async (
    workoutLogId: string,
    sets: { id?: string; exerciseId: string; setNumber: number; weight: number; reps: number }[]
  ): Promise<void> => {
    const cleanSets = sets.filter((s) => s.reps > 0 && s.weight >= 0);
    const totalVolume = Math.round(
      cleanSets.reduce((acc, s) => acc + calculateSetVolume(s.weight, s.reps), 0)
    );
    const totalSets = cleanSets.length;
    const nowStamp = Date.now();

    const normalizedSets: SetLog[] = cleanSets.map((s, idx) => ({
      id: s.id || `slog_${workoutLogId}_${idx}_${nowStamp}`,
      workoutLogId,
      exerciseId: s.exerciseId,
      setNumber: s.setNumber,
      setType: 'N',
      weight: s.weight,
      reps: s.reps,
      isCompleted: true,
      estimatedOneRepMax: calculate1RM(s.weight, s.reps),
      isPr: false,
    }));

    if (Platform.OS === 'web') {
      const jsonLogs = await AsyncStorage.getItem(WEB_STORAGE_KEYS.WORKOUT_LOGS);
      const jsonSets = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SET_LOGS);
      const logs: WorkoutLog[] = jsonLogs ? JSON.parse(jsonLogs) : [];
      const allSets: SetLog[] = jsonSets ? JSON.parse(jsonSets) : [];

      const updatedLogs = logs.map((l) =>
        l.id === workoutLogId ? { ...l, totalVolume, totalSets } : l
      );
      const remainingSets = allSets.filter((s) => s.workoutLogId !== workoutLogId);

      await AsyncStorage.setItem(WEB_STORAGE_KEYS.WORKOUT_LOGS, JSON.stringify(updatedLogs));
      await AsyncStorage.setItem(
        WEB_STORAGE_KEYS.SET_LOGS,
        JSON.stringify([...normalizedSets, ...remainingSets])
      );
      return;
    }

    const db = getDB();
    if (db) {
      db.withTransactionSync(() => {
        db.runSync(`DELETE FROM set_logs WHERE workoutLogId = ?;`, [workoutLogId]);
        for (const s of normalizedSets) {
          db.runSync(
            `INSERT INTO set_logs (id, workoutLogId, exerciseId, setNumber, setType, weight, reps, rpe, isCompleted, estimatedOneRepMax, isPr, prType)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [
              s.id,
              workoutLogId,
              s.exerciseId,
              s.setNumber,
              s.setType,
              s.weight,
              s.reps,
              null,
              1,
              s.estimatedOneRepMax,
              0,
              null,
            ]
          );
        }
        db.runSync(
          `UPDATE workout_logs SET totalVolume = ?, totalSets = ? WHERE id = ?;`,
          [totalVolume, totalSets, workoutLogId]
        );
      });
    }
  },

  getPreviousSetsForExercise: async (exerciseId: string): Promise<SetLog[]> => {
    if (Platform.OS === 'web') {
      const allLogs = await WorkoutLogRepository.getAll();
      for (const log of allLogs) {
        const matchingSets = (log.sets || []).filter((s) => s.exerciseId === exerciseId && s.isCompleted);
        if (matchingSets.length > 0) {
          return matchingSets;
        }
      }
      return [];
    }

    const db = getDB();
    if (!db) return [];

    const latestWorkout = db.getFirstSync<{ workoutLogId: string }>(
      `SELECT s.workoutLogId FROM set_logs s
       JOIN workout_logs w ON s.workoutLogId = w.id
       WHERE s.exerciseId = ? AND s.isCompleted = 1
       ORDER BY w.startTime DESC LIMIT 1;`,
      [exerciseId]
    );

    if (!latestWorkout) return [];

    return db.getAllSync<SetLog>(
      `SELECT * FROM set_logs WHERE workoutLogId = ? AND exerciseId = ? ORDER BY setNumber ASC;`,
      [latestWorkout.workoutLogId, exerciseId]
    );
  },

  getExerciseHistory: async (
    exerciseId: string
  ): Promise<{ date: string; maxWeight: number; estimated1RM: number; totalVolume: number }[]> => {
    const all = await WorkoutLogRepository.getAll();
    const historyMap = new Map<string, { date: string; maxWeight: number; estimated1RM: number; totalVolume: number }>();

    for (const log of all) {
      const matchingSets = (log.sets || []).filter((s) => s.exerciseId === exerciseId && s.isCompleted);
      if (matchingSets.length > 0) {
        const dateStr = toLocalDateString(new Date(log.startTime));
        let maxWeight = 0;
        let max1RM = 0;
        let volume = 0;

        for (const s of matchingSets) {
          if (s.weight > maxWeight) maxWeight = s.weight;
          if (s.estimatedOneRepMax > max1RM) max1RM = s.estimatedOneRepMax;
          volume += s.weight * s.reps;
        }

        historyMap.set(dateStr, {
          date: dateStr,
          maxWeight,
          estimated1RM: Math.round(max1RM * 10) / 10,
          totalVolume: volume,
        });
      }
    }

    return Array.from(historyMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  },

  getExerciseSessionHistory: async (
    exerciseId: string,
    limit = 25
  ): Promise<ExerciseSessionHistoryItem[]> => {
    if (Platform.OS === 'web') {
      const all = await WorkoutLogRepository.getAll();
      const sortedLogs = [...all].sort((a, b) => b.startTime.localeCompare(a.startTime));
      const sessions: ExerciseSessionHistoryItem[] = [];

      for (const log of sortedLogs) {
        const matchingSets = (log.sets || [])
          .filter((s) => s.exerciseId === exerciseId && s.isCompleted)
          .sort((a, b) => a.setNumber - b.setNumber);
        if (matchingSets.length === 0) continue;

        let bestWeight = 0;
        let max1RM = 0;
        let hasPr = false;
        const formattedSets: ExerciseSessionSetItem[] = matchingSets.map((s) => {
          if (s.weight > bestWeight) bestWeight = s.weight;
          if (s.estimatedOneRepMax > max1RM) max1RM = s.estimatedOneRepMax;
          if (s.isPr) hasPr = true;
          return {
            setNumber: s.setNumber,
            weight: s.weight,
            reps: s.reps,
            estimatedOneRepMax: s.estimatedOneRepMax,
            isPr: Boolean(s.isPr),
          };
        });

        sessions.push({
          workoutLogId: log.id,
          workoutName: log.name,
          date: toLocalDateString(new Date(log.startTime)),
          startTime: log.startTime,
          sets: formattedSets,
          bestWeight,
          best1RM: Math.round(max1RM * 10) / 10,
          hasPr,
        });

        if (sessions.length >= limit) break;
      }

      return sessions;
    }

    const db = getDB();
    if (!db) return [];

    interface JoinedSessionRow {
      workoutLogId: string;
      workoutName: string;
      startTime: string;
      setNumber: number;
      weight: number;
      reps: number;
      estimatedOneRepMax: number;
      isPr: number | boolean;
    }

    const rows = db.getAllSync<JoinedSessionRow>(
      `SELECT
         s.workoutLogId,
         w.name AS workoutName,
         w.startTime,
         s.setNumber,
         s.weight,
         s.reps,
         s.estimatedOneRepMax,
         s.isPr
       FROM set_logs s
       JOIN workout_logs w ON s.workoutLogId = w.id
       WHERE s.exerciseId = ? AND s.isCompleted = 1
       ORDER BY w.startTime DESC, s.setNumber ASC;`,
      [exerciseId]
    );

    const sessions: ExerciseSessionHistoryItem[] = [];
    const byLogId = new Map<string, ExerciseSessionHistoryItem>();
    const max1RMByLogId = new Map<string, number>();

    for (const row of rows) {
      let entry = byLogId.get(row.workoutLogId);
      if (!entry) {
        if (sessions.length >= limit) break;
        entry = {
          workoutLogId: row.workoutLogId,
          workoutName: row.workoutName,
          date: toLocalDateString(new Date(row.startTime)),
          startTime: row.startTime,
          sets: [],
          bestWeight: 0,
          best1RM: 0,
          hasPr: false,
        };
        byLogId.set(row.workoutLogId, entry);
        max1RMByLogId.set(row.workoutLogId, 0);
        sessions.push(entry);
      }

      const isPr = Boolean(row.isPr);
      entry.sets.push({
        setNumber: row.setNumber,
        weight: row.weight,
        reps: row.reps,
        estimatedOneRepMax: row.estimatedOneRepMax,
        isPr,
      });
      if (row.weight > entry.bestWeight) entry.bestWeight = row.weight;
      const curMax1RM = max1RMByLogId.get(row.workoutLogId) || 0;
      if (row.estimatedOneRepMax > curMax1RM) {
        max1RMByLogId.set(row.workoutLogId, row.estimatedOneRepMax);
        entry.best1RM = Math.round(row.estimatedOneRepMax * 10) / 10;
      }
      if (isPr) entry.hasPr = true;
    }

    return sessions;
  },

  getVolumeStats: async (): Promise<VolumeStats> => {
    const allLogs = await WorkoutLogRepository.getAll();
    const todayStr = getTodayDateString();
    const currentMonthPrefix = todayStr.slice(0, 7);

    const thisWeekDays = getWeekDates(todayStr);
    const thisWeekStart = thisWeekDays[0].dateString;
    const thisWeekEnd = thisWeekDays[6].dateString;

    const lastWeekDays = getWeekDates(addDays(todayStr, -7));
    const lastWeekStart = lastWeekDays[0].dateString;
    const lastWeekEnd = lastWeekDays[6].dateString;

    const trendWeeks: { monday: string; sunday: string; volume: number }[] = [];
    for (let offset = -7; offset <= 0; offset++) {
      const days = getWeekDates(addDays(todayStr, offset * 7));
      trendWeeks.push({
        monday: days[0].dateString,
        sunday: days[6].dateString,
        volume: 0,
      });
    }

    let allTimeVolume = 0;
    let thisWeekVolume = 0;
    let lastWeekVolume = 0;
    let thisMonthVolume = 0;
    const groupTotals = new Map<string, number>();

    for (const log of allLogs) {
      const setsVolume = (log.sets || []).reduce(
        (acc, s) => acc + (s.isCompleted ? Math.max(0, s.weight * s.reps) : 0),
        0
      );
      const logVolume = log.totalVolume > 0 ? log.totalVolume : setsVolume;
      const localDate = toLocalDateString(new Date(log.startTime));

      allTimeVolume += logVolume;

      if (localDate >= thisWeekStart && localDate <= thisWeekEnd) {
        thisWeekVolume += logVolume;
      }
      if (localDate >= lastWeekStart && localDate <= lastWeekEnd) {
        lastWeekVolume += logVolume;
      }
      if (localDate.startsWith(currentMonthPrefix)) {
        thisMonthVolume += logVolume;
      }

      for (const week of trendWeeks) {
        if (localDate >= week.monday && localDate <= week.sunday) {
          week.volume += logVolume;
          break;
        }
      }

      const grp = getGroupName(log.name);
      groupTotals.set(grp, (groupTotals.get(grp) || 0) + logVolume);
    }

    const weekDeltaPercent =
      lastWeekVolume > 0
        ? Math.round(((thisWeekVolume - lastWeekVolume) / lastWeekVolume) * 100)
        : null;

    const volumeByGroup: VolumeGroupItem[] = Array.from(groupTotals.entries())
      .map(([group, volume]) => ({
        group,
        volume: Math.round(volume),
        color: getGroupStyle(group).color,
        percentage: allTimeVolume > 0 ? Math.round((volume / allTimeVolume) * 100) : 0,
      }))
      .sort((a, b) => b.volume - a.volume);

    const weeklyTrend =
      allTimeVolume === 0
        ? []
        : trendWeeks.map((w) => ({
            date: w.monday,
            value: Math.round(w.volume),
          }));

    return {
      allTimeVolume: Math.round(allTimeVolume),
      totalWorkouts: allLogs.length,
      thisWeekVolume: Math.round(thisWeekVolume),
      lastWeekVolume: Math.round(lastWeekVolume),
      weekDeltaPercent,
      thisMonthVolume: Math.round(thisMonthVolume),
      weeklyTrend,
      volumeByGroup,
    };
  },
};
