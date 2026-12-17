import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';
import { Routine, RoutineExercise, RoutineSet, SetType } from '../../types';
import { ExerciseRepository } from './exerciseRepository';
import { Colors } from '../../theme/colors';

export const RoutineRepository = {
  getAll: async (includeArchived = false): Promise<Routine[]> => {
    const exercises = await ExerciseRepository.getAll();
    const exMap = new Map(exercises.map((e) => [e.id, e]));

    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.ROUTINES);
      const routines: Routine[] = json ? JSON.parse(json) : [];
      const filtered = includeArchived ? routines : routines.filter((r) => !r.isArchived);

      return filtered.map((r) => ({
        ...r,
        isArchived: Boolean(r.isArchived),
        exercises: (r.exercises || []).map((re) => ({
          ...re,
          exercise: exMap.get(re.exerciseId),
          sets: (re.sets || []).slice().sort((a, b) => a.setNumber - b.setNumber),
        })),
      }));
    }

    const db = getDB();
    if (!db) return [];

    const routines = db.getAllSync<Routine>(
      includeArchived
        ? `SELECT * FROM routines ORDER BY createdAt DESC;`
        : `SELECT * FROM routines WHERE COALESCE(isArchived, 0) = 0 ORDER BY createdAt DESC;`
    );
    if (routines.length === 0) return [];

    const allRoutineExercises = db.getAllSync<RoutineExercise>(
      `SELECT * FROM routine_exercises ORDER BY orderIndex ASC;`
    );
    const allRoutineSets = db.getAllSync<RoutineSet>(
      `SELECT * FROM routine_sets ORDER BY setNumber ASC;`
    );

    const setsByRoutineExId = new Map<string, RoutineSet[]>();
    for (const s of allRoutineSets) {
      const list = setsByRoutineExId.get(s.routineExerciseId);
      if (list) {
        list.push(s);
      } else {
        setsByRoutineExId.set(s.routineExerciseId, [s]);
      }
    }

    const exercisesByRoutineId = new Map<string, RoutineExercise[]>();
    for (const re of allRoutineExercises) {
      const populated: RoutineExercise = {
        ...re,
        exercise: exMap.get(re.exerciseId),
        sets: setsByRoutineExId.get(re.id) || [],
      };
      const list = exercisesByRoutineId.get(re.routineId);
      if (list) {
        list.push(populated);
      } else {
        exercisesByRoutineId.set(re.routineId, [populated]);
      }
    }

    return routines.map((r) => ({
      ...r,
      isArchived: Boolean(r.isArchived),
      iconKey: r.iconKey || undefined,
      exercises: exercisesByRoutineId.get(r.id) || [],
    }));
  },

  getById: async (id: string): Promise<Routine | null> => {
    const all = await RoutineRepository.getAll(true);
    return all.find((r) => r.id === id) || null;
  },

  save: async (
    routine: Omit<Routine, 'id' | 'createdAt' | 'updatedAt' | 'exercises'> & {
      id?: string;
      exercises: (Omit<RoutineExercise, 'id' | 'routineId' | 'sets'> & {
        sets?: Omit<RoutineSet, 'id' | 'routineExerciseId'>[];
      })[];
    }
  ): Promise<Routine> => {
    const now = new Date().toISOString();
    const id = routine.id || `routine_${Date.now()}`;
    const existing = routine.id ? await RoutineRepository.getById(routine.id) : null;

    const populatedExercises: RoutineExercise[] = routine.exercises.map((e, index) => {
      const reId = `re_${id}_${index}_${Date.now()}`;
      const sets: RoutineSet[] =
        e.sets && e.sets.length > 0
          ? e.sets.map((s, sIdx) => ({
              ...s,
              id: `rset_${reId}_${sIdx + 1}`,
              routineExerciseId: reId,
              setNumber: sIdx + 1,
            }))
          : Array.from({ length: Math.max(1, e.targetSets || 3) }, (_, sIdx) => ({
              id: `rset_${reId}_${sIdx + 1}`,
              routineExerciseId: reId,
              setNumber: sIdx + 1,
              setType: 'N' as SetType,
              repsMin: e.targetRepsMin || 8,
              repsMax: e.targetRepsMax || 12,
            }));

      return {
        ...e,
        id: reId,
        routineId: id,
        orderIndex: index,
        sets,
      };
    });

    const resolvedIconKey = 'iconKey' in routine ? routine.iconKey : existing?.iconKey;

    const populatedRoutine: Routine = {
      id,
      planId: routine.planId ?? existing?.planId,
      isArchived: routine.isArchived ?? existing?.isArchived ?? false,
      name: routine.name,
      description: routine.description,
      colorHex: routine.colorHex || existing?.colorHex || Colors.primary,
      iconKey: resolvedIconKey,
      targetSplit: routine.targetSplit || existing?.targetSplit || 'Full Body',
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      exercises: populatedExercises,
    };

    if (Platform.OS === 'web') {
      const all = await RoutineRepository.getAll(true);
      const existingIdx = all.findIndex((r) => r.id === id);
      if (existingIdx >= 0) {
        all[existingIdx] = populatedRoutine;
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
          `INSERT OR REPLACE INTO routines (id, planId, isArchived, name, description, colorHex, iconKey, targetSplit, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            populatedRoutine.id,
            populatedRoutine.planId || null,
            populatedRoutine.isArchived ? 1 : 0,
            populatedRoutine.name,
            populatedRoutine.description || null,
            populatedRoutine.colorHex || Colors.primary,
            populatedRoutine.iconKey || null,
            populatedRoutine.targetSplit || 'Full Body',
            populatedRoutine.createdAt,
            populatedRoutine.updatedAt,
          ]
        );

        db.runSync(`DELETE FROM routine_exercises WHERE routineId = ?;`, [id]);

        populatedExercises.forEach((ex, idx) => {
          db.runSync(
            `INSERT INTO routine_exercises (id, routineId, exerciseId, orderIndex, targetSets, targetRepsMin, targetRepsMax, targetRpe, restSeconds, model, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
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
              ex.model || null,
              ex.notes || null,
            ]
          );

          (ex.sets || []).forEach((s) => {
            db.runSync(
              `INSERT INTO routine_sets (id, routineExerciseId, setNumber, setType, repsMin, repsMax, weightKg)
               VALUES (?, ?, ?, ?, ?, ?, ?);`,
              [s.id, ex.id, s.setNumber, s.setType, s.repsMin, s.repsMax, s.weightKg ?? null]
            );
          });
        });
      });
    }

    return populatedRoutine;
  },

  updateRestSeconds: async (routineExerciseId: string, restSeconds: number): Promise<void> => {
    const clean = Math.max(10, Math.round(restSeconds));
    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.ROUTINES);
      const routines: Routine[] = json ? JSON.parse(json) : [];
      let changed = false;
      for (const r of routines) {
        for (const re of r.exercises || []) {
          if (re.id === routineExerciseId) {
            re.restSeconds = clean;
            changed = true;
          }
        }
      }
      if (changed) {
        await AsyncStorage.setItem(WEB_STORAGE_KEYS.ROUTINES, JSON.stringify(routines));
      }
      return;
    }

    const db = getDB();
    if (db) {
      db.runSync(`UPDATE routine_exercises SET restSeconds = ? WHERE id = ?;`, [clean, routineExerciseId]);
    }
  },

  saveSessionAsRoutine: async (
    routineId: string,
    sessionExercises: Array<{
      exerciseId: string;
      restSeconds: number;
      model?: string;
      notes?: string;
      sets: Array<{ setType: SetType; repsMin: number; repsMax: number }>;
    }>
  ): Promise<void> => {
    const existing = await RoutineRepository.getById(routineId);
    if (!existing) return;

    await RoutineRepository.save({
      id: existing.id,
      planId: existing.planId,
      isArchived: existing.isArchived,
      name: existing.name,
      description: existing.description,
      colorHex: existing.colorHex,
      iconKey: existing.iconKey,
      targetSplit: existing.targetSplit,
      exercises: sessionExercises.map((ex, idx) => {
        const working = ex.sets.filter((s) => s.setType !== 'W');
        const basis = working.length > 0 ? working : ex.sets;
        const minReps = basis.length > 0 ? Math.min(...basis.map((s) => s.repsMin)) : 8;
        const maxReps = basis.length > 0 ? Math.max(...basis.map((s) => s.repsMax)) : 12;
        return {
          exerciseId: ex.exerciseId,
          orderIndex: idx,
          targetSets: Math.max(1, working.length || ex.sets.length),
          targetRepsMin: minReps,
          targetRepsMax: maxReps,
          restSeconds: ex.restSeconds,
          model: ex.model,
          notes: ex.notes,
          sets: ex.sets.map((s, sIdx) => ({
            setNumber: sIdx + 1,
            setType: s.setType,
            repsMin: s.repsMin,
            repsMax: s.repsMax,
          })),
        };
      }),
    });
  },

  delete: async (id: string): Promise<void> => {
    if (Platform.OS === 'web') {
      const all = await RoutineRepository.getAll(true);
      const filtered = all.filter((r) => r.id !== id);
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.ROUTINES, JSON.stringify(filtered));
      return;
    }

    const db = getDB();
    if (db) {
      db.runSync(`DELETE FROM routines WHERE id = ?;`, [id]);
    }
  },

  swapRoutineExercise: async (
    routineExerciseId: string,
    newExerciseId: string,
    restSeconds?: number
  ): Promise<void> => {
    const now = new Date().toISOString();
    const cleanRest =
      typeof restSeconds === 'number' && restSeconds > 0 ? Math.max(10, Math.round(restSeconds)) : null;

    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.ROUTINES);
      const routines: Routine[] = json ? JSON.parse(json) : [];
      let changed = false;
      for (const r of routines) {
        for (const re of r.exercises || []) {
          if (re.id === routineExerciseId) {
            re.exerciseId = newExerciseId;
            if (cleanRest !== null) re.restSeconds = cleanRest;
            r.updatedAt = now;
            changed = true;
          }
        }
      }
      if (changed) {
        await AsyncStorage.setItem(WEB_STORAGE_KEYS.ROUTINES, JSON.stringify(routines));
      }
      return;
    }

    const db = getDB();
    if (db) {
      db.withTransactionSync(() => {
        const parent = db.getFirstSync<{ routineId: string }>(
          `SELECT routineId FROM routine_exercises WHERE id = ?;`,
          [routineExerciseId]
        );
        db.runSync(
          `UPDATE routine_exercises SET exerciseId = ?, restSeconds = COALESCE(?, restSeconds) WHERE id = ?;`,
          [newExerciseId, cleanRest, routineExerciseId]
        );
        if (parent?.routineId) {
          db.runSync(`UPDATE routines SET updatedAt = ? WHERE id = ?;`, [now, parent.routineId]);
        }
      });
    }
  },

  setPlanRoutinesActive: async (targetPlanId: string): Promise<Routine[]> => {
    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.ROUTINES);
      const routines: Routine[] = json ? JSON.parse(json) : [];
      const updated = routines.map((r) => {
        if (r.planId === targetPlanId) return { ...r, isArchived: false };
        if (r.planId && r.planId !== targetPlanId) return { ...r, isArchived: true };
        return r;
      });
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.ROUTINES, JSON.stringify(updated));
      return RoutineRepository.getAll(false);
    }

    const db = getDB();
    if (db) {
      db.withTransactionSync(() => {
        db.runSync(`UPDATE routines SET isArchived = 0 WHERE planId = ?;`, [targetPlanId]);
        db.runSync(`UPDATE routines SET isArchived = 1 WHERE planId IS NOT NULL AND planId != ?;`, [
          targetPlanId,
        ]);
      });
    }
    return RoutineRepository.getAll(false);
  },
};
