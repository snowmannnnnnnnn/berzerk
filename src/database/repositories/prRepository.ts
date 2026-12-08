import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../db';
import { PersonalRecord, SetLog, WorkoutLog } from '../../types';
import { calculate1RM } from '../../utils/prCalculator';
import { ExerciseRepository } from './exerciseRepository';
import { WorkoutLogRepository } from './workoutLogRepository';

export interface ExercisePRHit {
  exerciseId: string;
  exerciseName: string;
  prType: '1RM' | 'Weight';
  newValue: number;
  prevValue: number;
  deltaValue: number;
  deltaPct: number;
  topSetLabel: string;
}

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

  evaluateExerciseSessionPRs: async (params: {
    exerciseId: string;
    exerciseName: string;
    bestWeight: number;
    bestReps: number;
    best1RM: number;
    best1RMWeight: number;
    best1RMReps: number;
    workoutLogId?: string;
  }): Promise<{ isBaseline: boolean; prHits: ExercisePRHit[] }> => {
    const {
      exerciseId,
      exerciseName,
      bestWeight,
      bestReps,
      best1RM,
      best1RMWeight,
      best1RMReps,
      workoutLogId,
    } = params;

    if (bestWeight <= 0 || (bestReps <= 0 && best1RMReps <= 0)) {
      return { isBaseline: false, prHits: [] };
    }

    const existingPRs = await PRRepository.getByExercise(exerciseId);
    const best1RMRecord = existingPRs.find((p) => p.prType === 'best_1rm');
    const heaviestWeightRecord = existingPRs.find((p) => p.prType === 'heaviest_weight');
    const now = new Date().toISOString();

    // Confirmed Baseline rule: first-ever logged session sets baselines with 0 PR hits
    if (!best1RMRecord && !heaviestWeightRecord) {
      if (best1RM > 0) {
        await PRRepository.savePR({
          id: `pr_1rm_${exerciseId}_${Date.now()}`,
          exerciseId,
          prType: 'best_1rm',
          value: best1RM,
          weight: best1RMWeight,
          reps: best1RMReps,
          achievedAt: now,
          workoutLogId,
        });
      }
      await PRRepository.savePR({
        id: `pr_wt_${exerciseId}_${Date.now() + 1}`,
        exerciseId,
        prType: 'heaviest_weight',
        value: bestWeight,
        weight: bestWeight,
        reps: bestReps,
        achievedAt: now,
        workoutLogId,
      });
      return { isBaseline: true, prHits: [] };
    }

    const prHits: ExercisePRHit[] = [];

    if (best1RM > 0 && (!best1RMRecord || best1RM > best1RMRecord.value)) {
      if (best1RMRecord && best1RMRecord.value > 0) {
        const deltaValue = Math.round((best1RM - best1RMRecord.value) * 10) / 10;
        const deltaPct = Math.round((deltaValue / best1RMRecord.value) * 1000) / 10;
        prHits.push({
          exerciseId,
          exerciseName,
          prType: '1RM',
          newValue: best1RM,
          prevValue: best1RMRecord.value,
          deltaValue,
          deltaPct,
          topSetLabel: `${best1RMWeight} kg × ${best1RMReps}`,
        });
      }
      await PRRepository.savePR({
        id: `pr_1rm_${exerciseId}_${Date.now()}`,
        exerciseId,
        prType: 'best_1rm',
        value: best1RM,
        weight: best1RMWeight,
        reps: best1RMReps,
        achievedAt: now,
        workoutLogId,
      });
    }

    if (bestWeight > 0 && (!heaviestWeightRecord || bestWeight > heaviestWeightRecord.value)) {
      if (heaviestWeightRecord && heaviestWeightRecord.value > 0) {
        const deltaValue = Math.round((bestWeight - heaviestWeightRecord.value) * 10) / 10;
        const deltaPct = Math.round((deltaValue / heaviestWeightRecord.value) * 1000) / 10;
        prHits.push({
          exerciseId,
          exerciseName,
          prType: 'Weight',
          newValue: bestWeight,
          prevValue: heaviestWeightRecord.value,
          deltaValue,
          deltaPct,
          topSetLabel: `${bestWeight} kg × ${bestReps}`,
        });
      }
      await PRRepository.savePR({
        id: `pr_wt_${exerciseId}_${Date.now() + 1}`,
        exerciseId,
        prType: 'heaviest_weight',
        value: bestWeight,
        weight: bestWeight,
        reps: bestReps,
        achievedAt: now,
        workoutLogId,
      });
    }

    return { isBaseline: false, prHits };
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

  rebuildAllFromLogs: async (): Promise<void> => {
    const allLogs = await WorkoutLogRepository.getAll();
    const chronological = [...allLogs].sort((a, b) => a.startTime.localeCompare(b.startTime));

    const best1RMByEx = new Map<string, PersonalRecord>();
    const heaviestByEx = new Map<string, PersonalRecord>();
    const isPrSetIds = new Set<string>();
    const logPrCounts = new Map<string, number>();

    for (const log of chronological) {
      let logPrHits = 0;
      const setsByEx = new Map<string, SetLog[]>();
      for (const s of log.sets || []) {
        if (!s.isCompleted || s.weight <= 0 || s.reps <= 0) continue;
        const list = setsByEx.get(s.exerciseId) || [];
        list.push(s);
        setsByEx.set(s.exerciseId, list);
      }

      for (const [exerciseId, exSets] of setsByEx.entries()) {
        let best1RM = 0;
        let best1RMSet: SetLog | null = null;
        let bestWeight = 0;
        let bestWeightSet: SetLog | null = null;

        for (const s of exSets) {
          const e1rm = calculate1RM(s.weight, s.reps);
          if (e1rm > best1RM) {
            best1RM = e1rm;
            best1RMSet = s;
          }
          if (s.weight > bestWeight || (s.weight === bestWeight && s.reps > (bestWeightSet?.reps || 0))) {
            bestWeight = s.weight;
            bestWeightSet = s;
          }
        }

        const prev1RM = best1RMByEx.get(exerciseId);
        const prevWeight = heaviestByEx.get(exerciseId);

        if (!prev1RM && !prevWeight) {
          // Baseline session: seeds initial records without awarding PR hits
          if (best1RM > 0 && best1RMSet) {
            best1RMByEx.set(exerciseId, {
              id: `pr_1rm_${exerciseId}_${log.id}`,
              exerciseId,
              prType: 'best_1rm',
              value: best1RM,
              weight: best1RMSet.weight,
              reps: best1RMSet.reps,
              achievedAt: log.startTime,
              workoutLogId: log.id,
            });
          }
          if (bestWeight > 0 && bestWeightSet) {
            heaviestByEx.set(exerciseId, {
              id: `pr_wt_${exerciseId}_${log.id}`,
              exerciseId,
              prType: 'heaviest_weight',
              value: bestWeight,
              weight: bestWeightSet.weight,
              reps: bestWeightSet.reps,
              achievedAt: log.startTime,
              workoutLogId: log.id,
            });
          }
          continue;
        }

        if (best1RM > 0 && best1RMSet && (!prev1RM || best1RM > prev1RM.value)) {
          if (prev1RM) {
            logPrHits += 1;
            isPrSetIds.add(best1RMSet.id);
          }
          best1RMByEx.set(exerciseId, {
            id: `pr_1rm_${exerciseId}_${log.id}`,
            exerciseId,
            prType: 'best_1rm',
            value: best1RM,
            weight: best1RMSet.weight,
            reps: best1RMSet.reps,
            achievedAt: log.startTime,
            workoutLogId: log.id,
          });
        }

        if (bestWeight > 0 && bestWeightSet && (!prevWeight || bestWeight > prevWeight.value)) {
          if (prevWeight) {
            logPrHits += 1;
            isPrSetIds.add(bestWeightSet.id);
          }
          heaviestByEx.set(exerciseId, {
            id: `pr_wt_${exerciseId}_${log.id}`,
            exerciseId,
            prType: 'heaviest_weight',
            value: bestWeight,
            weight: bestWeightSet.weight,
            reps: bestWeightSet.reps,
            achievedAt: log.startTime,
            workoutLogId: log.id,
          });
        }
      }

      logPrCounts.set(log.id, logPrHits);
    }

    const rebuiltPRs: PersonalRecord[] = [
      ...Array.from(best1RMByEx.values()),
      ...Array.from(heaviestByEx.values()),
    ];

    if (Platform.OS === 'web') {
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.PRS, JSON.stringify(rebuiltPRs));

      const rawLogsJson = await AsyncStorage.getItem(WEB_STORAGE_KEYS.WORKOUT_LOGS);
      const rawLogs: WorkoutLog[] = rawLogsJson ? JSON.parse(rawLogsJson) : [];
      const updatedLogs = rawLogs.map((l) => ({
        ...l,
        prCount: logPrCounts.get(l.id) ?? 0,
      }));
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.WORKOUT_LOGS, JSON.stringify(updatedLogs));

      const rawSetsJson = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SET_LOGS);
      const rawSets: SetLog[] = rawSetsJson ? JSON.parse(rawSetsJson) : [];
      const updatedSets = rawSets.map((s) => ({
        ...s,
        isPr: isPrSetIds.has(s.id),
      }));
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.SET_LOGS, JSON.stringify(updatedSets));
      return;
    }

    const db = getDB();
    if (db) {
      db.withTransactionSync(() => {
        db.runSync(`DELETE FROM personal_records;`);
        for (const pr of rebuiltPRs) {
          db.runSync(
            `INSERT INTO personal_records (id, exerciseId, prType, value, reps, weight, achievedAt, workoutLogId)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
            [pr.id, pr.exerciseId, pr.prType, pr.value, pr.reps, pr.weight, pr.achievedAt, pr.workoutLogId || null]
          );
        }

        db.runSync(`UPDATE set_logs SET isPr = 0;`);
        for (const setId of isPrSetIds) {
          db.runSync(`UPDATE set_logs SET isPr = 1 WHERE id = ?;`, [setId]);
        }
        for (const [logId, cnt] of logPrCounts.entries()) {
          db.runSync(`UPDATE workout_logs SET prCount = ? WHERE id = ?;`, [cnt, logId]);
        }
      });
    }
  },
};
