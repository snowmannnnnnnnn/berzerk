import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';
import { WorkoutLog, SetLog } from '../../types';
import { toLocalDateString } from '../../utils/dateUtils';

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
    return logs.map((log) => {
      const sets = db.getAllSync<SetLog>(
        `SELECT * FROM set_logs WHERE workoutLogId = ? ORDER BY setNumber ASC;`,
        [log.id]
      );
      return {
        ...log,
        sets: sets.map((s) => ({
          ...s,
          isCompleted: Boolean(s.isCompleted),
          isPr: Boolean(s.isPr),
        })),
      };
    });
  },

  getById: async (id: string): Promise<WorkoutLog | null> => {
    const all = await WorkoutLogRepository.getAll();
    return all.find((l) => l.id === id) || null;
  },

  getLogsBetween: async (startDateStr: string, endDateStr: string): Promise<WorkoutLog[]> => {
    const all = await WorkoutLogRepository.getAll();
    return all.filter((log) => {
      const localDay = toLocalDateString(new Date(log.startTime));
      return localDay >= startDateStr && localDay <= endDateStr;
    });
  },

  getLogsForDate: async (dateStr: string): Promise<WorkoutLog[]> => {
    const all = await WorkoutLogRepository.getAll();
    return all.filter((log) => toLocalDateString(new Date(log.startTime)) === dateStr);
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
      const allLogs = await WorkoutLogRepository.getAll();
      const allSetsJson = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SET_LOGS);
      let allSets: SetLog[] = allSetsJson ? JSON.parse(allSetsJson) : [];

      allLogs.unshift(populatedWorkout);
      allSets = [...populatedSets, ...allSets];

      await AsyncStorage.setItem(WEB_STORAGE_KEYS.WORKOUT_LOGS, JSON.stringify(allLogs));
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.SET_LOGS, JSON.stringify(allSets));
      return populatedWorkout;
    }

    const db = getDB();
    if (db) {
      db.withTransactionSync(() => {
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
};
