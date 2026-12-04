import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';
import { Exercise, MuscleGroup, EquipmentType } from '../../types';

export const ExerciseRepository = {
  getAll: async (): Promise<Exercise[]> => {
    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.EXERCISES);
      return json ? JSON.parse(json) : [];
    }

    const db = getDB();
    if (!db) return [];
    return db.getAllSync<Exercise>(`SELECT * FROM exercises ORDER BY name ASC;`);
  },

  getById: async (id: string): Promise<Exercise | null> => {
    if (Platform.OS === 'web') {
      const all = await ExerciseRepository.getAll();
      return all.find((e) => e.id === id) || null;
    }

    const db = getDB();
    if (!db) return null;
    return db.getFirstSync<Exercise>(`SELECT * FROM exercises WHERE id = ?;`, [id]) || null;
  },

  search: async (query: string, category?: MuscleGroup, equipment?: EquipmentType): Promise<Exercise[]> => {
    const all = await ExerciseRepository.getAll();
    let filtered = all;

    if (query.trim()) {
      const q = query.toLowerCase();
      filtered = filtered.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          (e.secondaryMuscles && e.secondaryMuscles.toLowerCase().includes(q))
      );
    }

    if (category) {
      filtered = filtered.filter((e) => e.category === category);
    }

    if (equipment) {
      filtered = filtered.filter((e) => e.equipment === equipment);
    }

    return filtered;
  },

  create: async (exercise: Omit<Exercise, 'id' | 'createdAt'>): Promise<Exercise> => {
    const id = `ex_custom_${Date.now()}`;
    const createdAt = new Date().toISOString();
    const newEx: Exercise = {
      ...exercise,
      id,
      createdAt,
      isCustom: true,
    };

    if (Platform.OS === 'web') {
      const all = await ExerciseRepository.getAll();
      all.push(newEx);
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.EXERCISES, JSON.stringify(all));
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

    return newEx;
  },
};
