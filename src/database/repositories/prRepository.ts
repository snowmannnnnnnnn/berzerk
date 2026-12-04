import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';
import { PersonalRecord } from '../../types';
import { ExerciseRepository } from './exerciseRepository';

export const PRRepository = {
  getAll: async (): Promise<PersonalRecord[]> => {
    const exercises = await ExerciseRepository.getAll();
    const exMap = new Map(exercises.map((e) => [e.id, e.name]));

    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.PRS);
      const prs: PersonalRecord[] = json ? JSON.parse(json) : [];
      return prs.map((p) => ({
        ...p,
        exerciseName: exMap.get(p.exerciseId) || 'Unknown Exercise',
      }));
    }

    const db = getDB();
    if (!db) return [];

    const rows = db.getAllSync<PersonalRecord>(`SELECT * FROM personal_records ORDER BY achievedAt DESC;`);
    return rows.map((p) => ({
      ...p,
      exerciseName: exMap.get(p.exerciseId) || 'Unknown Exercise',
    }));
  },

  getByExercise: async (exerciseId: string): Promise<PersonalRecord[]> => {
    const all = await PRRepository.getAll();
    return all.filter((p) => p.exerciseId === exerciseId);
  },

  checkAndRecordPR: async (
    exerciseId: string,
    weight: number,
    reps: number,
    estimated1RM: number,
    workoutLogId?: string
  ): Promise<{ isPR: boolean; prType?: '1RM' | 'Weight' | 'Volume' }> => {
    if (weight <= 0 || reps <= 0) return { isPR: false };

    const existingPRs = await PRRepository.getByExercise(exerciseId);
    const best1RMRecord = existingPRs.find((p) => p.prType === 'best_1rm');
    const heaviestWeightRecord = existingPRs.find((p) => p.prType === 'heaviest_weight');

    let isNew1RM = false;
    let isNewWeight = false;

    if (!best1RMRecord || estimated1RM > best1RMRecord.value) {
      isNew1RM = true;
    }

    if (!heaviestWeightRecord || weight > heaviestWeightRecord.value) {
      isNewWeight = true;
    }

    const now = new Date().toISOString();

    if (isNew1RM) {
      const newPR: PersonalRecord = {
        id: `pr_1rm_${exerciseId}_${Date.now()}`,
        exerciseId,
        prType: 'best_1rm',
        value: estimated1RM,
        weight,
        reps,
        achievedAt: now,
        workoutLogId,
      };
      await PRRepository.savePR(newPR);
      return { isPR: true, prType: '1RM' };
    }

    if (isNewWeight) {
      const newPR: PersonalRecord = {
        id: `pr_wt_${exerciseId}_${Date.now()}`,
        exerciseId,
        prType: 'heaviest_weight',
        value: weight,
        weight,
        reps,
        achievedAt: now,
        workoutLogId,
      };
      await PRRepository.savePR(newPR);
      return { isPR: true, prType: 'Weight' };
    }

    return { isPR: false };
  },

  savePR: async (pr: PersonalRecord): Promise<void> => {
    if (Platform.OS === 'web') {
      const json = await AsyncStorage.getItem(WEB_STORAGE_KEYS.PRS);
      let prs: PersonalRecord[] = json ? JSON.parse(json) : [];
      prs = prs.filter((p) => !(p.exerciseId === pr.exerciseId && p.prType === pr.prType));
      prs.unshift(pr);
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.PRS, JSON.stringify(prs));
      return;
    }

    const db = getDB();
    if (db) {
      db.runSync(`DELETE FROM personal_records WHERE exerciseId = ? AND prType = ?;`, [pr.exerciseId, pr.prType]);
      db.runSync(
        `INSERT INTO personal_records (id, exerciseId, prType, value, reps, weight, achievedAt, workoutLogId)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
        [pr.id, pr.exerciseId, pr.prType, pr.value, pr.reps, pr.weight, pr.achievedAt, pr.workoutLogId || null]
      );
    }
  },
};
