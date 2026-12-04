import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';
import { Routine, RoutineExercise, Exercise } from '../../types';
import { ExerciseRepository } from './exerciseRepository';

export const RoutineRepository = {
  getAll: async (): Promise<Routine[]> => {
    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.ROUTINES);
      const routines: Routine[] = json ? JSON.parse(json) : [];
      const exercises = await ExerciseRepository.getAll();
      const exMap = new Map(exercises.map((e) => [e.id, e]));

      return routines.map((r) => ({
        ...r,
        exercises: (r.exercises || []).map((re) => ({
          ...re,
          exercise: exMap.get(re.exerciseId),
        })),
      }));
    }

    const db = getDB();
    if (!db) return [];

    const routines = db.getAllSync<Routine>(`SELECT * FROM routines ORDER BY createdAt DESC;`);
    const allExercises = await ExerciseRepository.getAll();
    const exMap = new Map(allExercises.map((e) => [e.id, e]));

    return routines.map((r) => {
      const rawExercises = db.getAllSync<RoutineExercise>(
        `SELECT * FROM routine_exercises WHERE routineId = ? ORDER BY orderIndex ASC;`,
        [r.id]
      );
      const populatedExercises = rawExercises.map((re) => ({
        ...re,
        exercise: exMap.get(re.exerciseId),
      }));
      return {
        ...r,
        exercises: populatedExercises,
      };
    });
  },

  getById: async (id: string): Promise<Routine | null> => {
    const all = await RoutineRepository.getAll();
    return all.find((r) => r.id === id) || null;
  },

  save: async (
    routine: Omit<Routine, 'id' | 'createdAt' | 'updatedAt' | 'exercises'> & {
      id?: string;
      exercises: Omit<RoutineExercise, 'id' | 'routineId'>[];
    }
  ): Promise<Routine> => {
    const now = new Date().toISOString();
    const id = routine.id || `routine_${Date.now()}`;

    const populatedRoutine: Routine = {
      id,
      name: routine.name,
      description: routine.description,
      colorHex: routine.colorHex || '#FF3B30',
      targetSplit: routine.targetSplit || 'Full Body',
      createdAt: now,
      updatedAt: now,
      exercises: routine.exercises.map((e, index) => ({
        ...e,
        id: `re_${id}_${index}_${Date.now()}`,
        routineId: id,
      })),
    };

    if (Platform.OS === 'web') {
      const all = await RoutineRepository.getAll();
      const existingIdx = all.findIndex((r) => r.id === id);
      if (existingIdx >= 0) {
        all[existingIdx] = { ...populatedRoutine, createdAt: all[existingIdx].createdAt };
      } else {
        all.unshift(populatedRoutine);
      }
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.ROUTINES, JSON.stringify(all));
      return populatedRoutine;
    }

    const db = getDB();
    if (db) {
      db.withTransactionSync(() => {
        db.runSync(
          `INSERT OR REPLACE INTO routines (id, name, description, colorHex, targetSplit, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?);`,
          [
            populatedRoutine.id,
            populatedRoutine.name,
            populatedRoutine.description || null,
            populatedRoutine.colorHex || '#FF3B30',
            populatedRoutine.targetSplit || 'Full Body',
            now,
            now,
          ]
        );

        db.runSync(`DELETE FROM routine_exercises WHERE routineId = ?;`, [id]);

        populatedRoutine.exercises?.forEach((ex, idx) => {
          db.runSync(
            `INSERT INTO routine_exercises (id, routineId, exerciseId, orderIndex, targetSets, targetRepsMin, targetRepsMax, targetRpe, restSeconds, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [
              ex.id,
              id,
              ex.exerciseId,
              idx,
              ex.targetSets,
              ex.targetRepsMin,
              ex.targetRepsMax,
              ex.targetRpe || null,
              ex.restSeconds || 90,
              ex.notes || null,
            ]
          );
        });
      });
    }

    return populatedRoutine;
  },

  delete: async (id: string): Promise<void> => {
    if (Platform.OS === 'web') {
      const all = await RoutineRepository.getAll();
      const filtered = all.filter((r) => r.id !== id);
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.ROUTINES, JSON.stringify(filtered));
      return;
    }

    const db = getDB();
    if (db) {
      db.runSync(`DELETE FROM routines WHERE id = ?;`, [id]);
    }
  },
};
