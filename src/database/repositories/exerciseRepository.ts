import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';
import { Exercise, MuscleGroup, EquipmentType } from '../../types';
import { filterAndRankExercises } from '../../utils/exerciseSearch';

let cachedAll: Exercise[] | null = null;
let cachedNameMap: Map<string, string> | null = null;

export const ExerciseRepository = {
  invalidateCache: (): void => {
    cachedAll = null;
    cachedNameMap = null;
  },

  getAll: async (): Promise<Exercise[]> => {
    if (cachedAll) return cachedAll;

    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.EXERCISES);
      const list: Exercise[] = json ? JSON.parse(json) : [];
      cachedAll = list
        .map((r) => ({ ...r, isCustom: Boolean(r.isCustom), personalNote: r.personalNote || undefined }))
        .sort((a, b) => a.name.localeCompare(b.name));
      return cachedAll;
    }

    const db = getDB();
    if (!db) return [];
    const rows = db.getAllSync<Exercise>(`SELECT * FROM exercises ORDER BY name ASC;`);
    cachedAll = rows.map((r) => ({
      ...r,
      isCustom: Boolean(r.isCustom),
      personalNote: r.personalNote || undefined,
    }));
    return cachedAll;
  },

  /**
   * Lightweight ID -> Name lookup that avoids reading ~450 KB of instructions text
   * on background callers (widgets, PR list, calendar day).
   */
  getNameMap: async (): Promise<Map<string, string>> => {
    if (cachedNameMap) return cachedNameMap;

    if (Platform.OS === 'web') {
      const all = await ExerciseRepository.getAll();
      cachedNameMap = new Map(all.map((e) => [e.id, e.name]));
      return cachedNameMap;
    }

    const db = getDB();
    if (!db) return new Map();
    const rows = db.getAllSync<{ id: string; name: string }>(`SELECT id, name FROM exercises;`);
    cachedNameMap = new Map(rows.map((r) => [r.id, r.name]));
    return cachedNameMap;
  },

  /**
   * Returns IDs of exercises used in active routines or previously logged workouts,
   * so pickers surface the user's frequent lifts at the very top of the 40-row page.
   */
  getFrequentIds: async (): Promise<Set<string>> => {
    if (Platform.OS === 'web') {
      const ids = new Set<string>();
      try {
        const routinesJson = await AsyncStorage.getItem(WEB_STORAGE_KEYS.ROUTINES);
        const routines: any[] = routinesJson ? JSON.parse(routinesJson) : [];
        for (const r of routines) {
          if (r.isArchived) continue;
          for (const re of r.exercises || []) {
            if (re.exerciseId) ids.add(re.exerciseId);
          }
        }
        const setsJson = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SET_LOGS);
        const sets: any[] = setsJson ? JSON.parse(setsJson) : [];
        for (const s of sets) {
          if (s.exerciseId) ids.add(s.exerciseId);
        }
      } catch {
        // ignore
      }
      return ids;
    }

    const db = getDB();
    if (!db) return new Set();
    const rows = db.getAllSync<{ exerciseId: string }>(`
      SELECT DISTINCT re.exerciseId AS exerciseId
      FROM routine_exercises re
      INNER JOIN routines r ON r.id = re.routineId
      WHERE COALESCE(r.isArchived, 0) = 0
      UNION
      SELECT DISTINCT exerciseId FROM set_logs;
    `);
    return new Set(rows.map((r) => r.exerciseId));
  },

  getById: async (id: string): Promise<Exercise | null> => {
    if (cachedAll) {
      const hit = cachedAll.find((e) => e.id === id);
      if (hit) return hit;
    }

    if (Platform.OS === 'web') {
      const all = await ExerciseRepository.getAll();
      return all.find((e) => e.id === id) || null;
    }

    const db = getDB();
    if (!db) return null;
    const row = db.getFirstSync<Exercise>(`SELECT * FROM exercises WHERE id = ?;`, [id]);
    return row
      ? { ...row, isCustom: Boolean(row.isCustom), personalNote: row.personalNote || undefined }
      : null;
  },

  search: async (query: string, category?: MuscleGroup, equipment?: EquipmentType): Promise<Exercise[]> => {
    const all = await ExerciseRepository.getAll();
    const ranked = filterAndRankExercises(all, query, { category: category || 'All' });
    return equipment ? ranked.filter((e) => e.equipment === equipment) : ranked;
  },

  create: async (exercise: Omit<Exercise, 'id' | 'createdAt'>): Promise<Exercise> => {
    const id = `ex_custom_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const createdAt = new Date().toISOString();
    const newEx: Exercise = {
      ...exercise,
      name: exercise.name.trim(),
      id,
      createdAt,
      isCustom: true,
    };

    if (Platform.OS === 'web') {
      const all = await ExerciseRepository.getAll();
      const next = [...all, newEx];
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.EXERCISES, JSON.stringify(next));
      ExerciseRepository.invalidateCache();
      return newEx;
    }

    const db = getDB();
    if (db) {
      db.runSync(
        `INSERT INTO exercises (id, name, category, secondaryMuscles, movementPattern, equipment, instructions, isCustom, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          newEx.id,
          newEx.name,
          newEx.category,
          newEx.secondaryMuscles || null,
          newEx.movementPattern || null,
          newEx.equipment,
          newEx.instructions || null,
          1,
          newEx.createdAt,
        ]
      );
    }

    ExerciseRepository.invalidateCache();
    return newEx;
  },

  updatePersonalNote: async (exerciseId: string, note: string): Promise<string | undefined> => {
    const trimmed = note.trim();
    const clean = trimmed.length > 0 ? trimmed : undefined;

    if (Platform.OS === 'web') {
      const all = await ExerciseRepository.getAll();
      const next = all.map((e) => (e.id === exerciseId ? { ...e, personalNote: clean } : e));
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.EXERCISES, JSON.stringify(next));
      ExerciseRepository.invalidateCache();
      return clean;
    }

    const db = getDB();
    if (db) {
      db.runSync(`UPDATE exercises SET personalNote = ? WHERE id = ?;`, [clean || null, exerciseId]);
    }
    ExerciseRepository.invalidateCache();
    return clean;
  },
};
