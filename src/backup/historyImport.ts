import { Platform } from 'react-native';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { PRRepository } from '../database/repositories/prRepository';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { calculate1RM, calculateSetVolume } from '../utils/prCalculator';
import { filterAndRankExercises, inferExerciseMetadata } from '../utils/exerciseSearch';
import { toLocalDateString } from '../utils/dateUtils';
import { syncBerzerkWidgets } from '../widgets/syncWidgets';
import { saveLocalAutoSnapshot } from './backupService';
import { Exercise, SetLog } from '../types';

const MAX_HISTORY_BYTES = 10 * 1024 * 1024; // 10 MB safety limit
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface HistorySetInput {
  weightKg: number;
  reps: number;
  rpe?: number;
}

export interface HistoryExerciseInput {
  exercise: string;
  exerciseId?: string;
  sets: HistorySetInput[];
}

export interface HistoryWorkoutInput {
  date: string; // YYYY-MM-DD
  name: string;
  durationMinutes?: number;
  notes?: string;
  exercises: HistoryExerciseInput[];
}

export interface HistoryFileV1 {
  formatVersion: 1;
  workouts: HistoryWorkoutInput[];
}

export interface ResolvedHistoryExercise {
  inputName: string;
  matchedExercise: Exercise | null;
  sets: HistorySetInput[];
}

export interface ResolvedHistoryWorkout {
  date: string;
  name: string;
  durationMinutes: number;
  notes: string;
  matchedRoutineId?: string;
  isDuplicate: boolean;
  exercises: ResolvedHistoryExercise[];
}

export interface HistoryImportPreview {
  totalWorkouts: number;
  newWorkoutsCount: number;
  skippedDuplicatesCount: number;
  totalSetsCount: number;
  matchedExercisesCount: number;
  newCustomExercises: string[];
  resolvedWorkouts: ResolvedHistoryWorkout[];
}

export type HistoryValidationResult =
  | { ok: true; preview: HistoryImportPreview }
  | { ok: false; error: string };

/**
 * Self-documenting template: the structure itself speaks for the needed data.
 */
export const HISTORY_IMPORT_TEMPLATE: HistoryFileV1 = {
  formatVersion: 1,
  workouts: [
    {
      date: '2026-12-01',
      name: 'Push A',
      durationMinutes: 55,
      notes: 'Optional workout note',
      exercises: [
        {
          exercise: 'Incline Dumbbell Press',
          sets: [
            { weightKg: 30, reps: 8 },
            { weightKg: 30, reps: 8 },
            { weightKg: 27.5, reps: 10 },
          ],
        },
        {
          exercise: 'Standing Cable Overhead Tricep Extension',
          sets: [
            { weightKg: 22.5, reps: 12 },
            { weightKg: 22.5, reps: 11 },
          ],
        },
      ],
    },
    {
      date: '2026-12-02',
      name: 'Legs A',
      durationMinutes: 60,
      exercises: [
        {
          exercise: 'Seated Hamstring Curl',
          sets: [
            { weightKg: 55, reps: 10, rpe: 8.5 },
            { weightKg: 55, reps: 9, rpe: 9 },
          ],
        },
      ],
    },
  ],
};

export async function exportHistoryTemplateFile(): Promise<{ ok: boolean; message: string }> {
  const jsonText = JSON.stringify(HISTORY_IMPORT_TEMPLATE, null, 2);
  const filename = 'berzerk-history.template.json';

  if (Platform.OS === 'web') {
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    return { ok: true, message: `Downloaded ${filename}` };
  }

  const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');

  const file = new File(Paths.cache, filename);
  await file.write(jsonText);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return { ok: false, message: `Saved ${filename} to cache, but sharing is unavailable.` };
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'BERZERK Past Lift History Template',
    UTI: 'public.json',
  });
  return { ok: true, message: `Shared ${filename}` };
}

const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

function matchExercise(
  inputName: string,
  inputId: string | undefined,
  byId: Map<string, Exercise>,
  byNormName: Map<string, Exercise>,
  allExercises: Exercise[]
): Exercise | null {
  if (inputId && byId.has(inputId)) {
    return byId.get(inputId) || null;
  }
  const nKey = normName(inputName);
  if (byNormName.has(nKey)) {
    return byNormName.get(nKey) || null;
  }
  const ranked = filterAndRankExercises(allExercises, inputName, { limit: 1 });
  if (ranked.length > 0) {
    const candidate = ranked[0];
    const candKey = normName(candidate.name);
    // Require strong overlap so unrelated names become clean custom exercises instead of wrong matches
    if (candKey.includes(nKey) || nKey.includes(candKey)) {
      return candidate;
    }
  }
  return null;
}

export async function validateAndPreviewHistoryImport(
  raw: unknown,
  byteLength?: number
): Promise<HistoryValidationResult> {
  if (byteLength !== undefined && byteLength > MAX_HISTORY_BYTES) {
    return { ok: false, error: 'History file exceeds the 10 MB safety limit.' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid history file: expected a JSON object.' };
  }

  const obj = raw as Record<string, unknown>;
  if (obj.formatVersion !== undefined && obj.formatVersion !== 1) {
    return { ok: false, error: `Unsupported formatVersion: ${String(obj.formatVersion)}` };
  }
  if (!Array.isArray(obj.workouts) || obj.workouts.length === 0) {
    return { ok: false, error: 'History file must include a non-empty "workouts" array.' };
  }

  const [allExercises, existingLogs, routines] = await Promise.all([
    ExerciseRepository.getAll(),
    WorkoutLogRepository.getAll(),
    RoutineRepository.getAll(true),
  ]);

  const byId = new Map(allExercises.map((e) => [e.id, e]));
  const byNormName = new Map(allExercises.map((e) => [normName(e.name), e]));
  const routineByNormName = new Map(routines.map((r) => [normName(r.name), r.id]));

  const existingKeys = new Set(
    existingLogs.map((l) => `${toLocalDateString(new Date(l.startTime))}|${normName(l.name)}`)
  );

  const resolvedWorkouts: ResolvedHistoryWorkout[] = [];
  const matchedUnique = new Set<string>();
  const newCustomSet = new Set<string>();
  let totalSetsCount = 0;
  let newWorkoutsCount = 0;
  let skippedDuplicatesCount = 0;

  for (let wIdx = 0; wIdx < obj.workouts.length; wIdx++) {
    const w = obj.workouts[wIdx] as Record<string, unknown>;
    if (!w || typeof w !== 'object') {
      return { ok: false, error: `Workout #${wIdx + 1} is malformed.` };
    }
    const date = typeof w.date === 'string' ? w.date.trim() : '';
    const name = typeof w.name === 'string' ? w.name.trim().slice(0, 120) : '';
    if (!DATE_RE.test(date)) {
      return {
        ok: false,
        error: `Workout #${wIdx + 1} has invalid date "${date}" (expected YYYY-MM-DD).`,
      };
    }
    if (!name) {
      return { ok: false, error: `Workout #${wIdx + 1} is missing a "name".` };
    }
    if (!Array.isArray(w.exercises) || w.exercises.length === 0) {
      return { ok: false, error: `Workout "${name}" (${date}) has no exercises.` };
    }

    const dur =
      typeof w.durationMinutes === 'number' && Number.isFinite(w.durationMinutes)
        ? Math.min(480, Math.max(1, Math.round(w.durationMinutes)))
        : 45;
    const notes = typeof w.notes === 'string' ? w.notes.trim().slice(0, 500) : '';

    const dupKey = `${date}|${normName(name)}`;
    const isDuplicate = existingKeys.has(dupKey);
    if (isDuplicate) skippedDuplicatesCount++;
    else newWorkoutsCount++;

    const resolvedExercises: ResolvedHistoryExercise[] = [];

    for (let eIdx = 0; eIdx < w.exercises.length; eIdx++) {
      const exObj = w.exercises[eIdx] as Record<string, unknown>;
      if (!exObj || typeof exObj !== 'object') {
        return { ok: false, error: `Invalid exercise #${eIdx + 1} in "${name}" (${date}).` };
      }
      const exName = typeof exObj.exercise === 'string' ? exObj.exercise.trim().slice(0, 120) : '';
      const exId = typeof exObj.exerciseId === 'string' ? exObj.exerciseId.trim() : undefined;
      if (!exName && !exId) {
        return { ok: false, error: `Exercise #${eIdx + 1} in "${name}" is missing "exercise" name.` };
      }
      if (!Array.isArray(exObj.sets) || exObj.sets.length === 0) {
        return { ok: false, error: `Exercise "${exName || exId}" in "${name}" has no sets.` };
      }

      const validSets: HistorySetInput[] = [];
      for (const sRaw of exObj.sets as Record<string, unknown>[]) {
        if (!sRaw || typeof sRaw !== 'object') continue;
        const reps = Number(sRaw.reps);
        const weightKg = Number(sRaw.weightKg ?? sRaw.weight ?? 0);
        const rpe = sRaw.rpe !== undefined ? Number(sRaw.rpe) : undefined;
        if (!Number.isFinite(reps) || reps <= 0 || reps > 500) continue;
        if (!Number.isFinite(weightKg) || weightKg < 0 || weightKg > 2000) continue;
        validSets.push({
          weightKg: Math.round(weightKg * 100) / 100,
          reps: Math.round(reps),
          rpe: rpe !== undefined && Number.isFinite(rpe) && rpe > 0 && rpe <= 10 ? rpe : undefined,
        });
      }
      if (validSets.length === 0) continue;

      const matched = matchExercise(exName || exId || '', exId, byId, byNormName, allExercises);
      if (matched) {
        matchedUnique.add(matched.id);
      } else {
        newCustomSet.add(exName || exId || 'Custom Exercise');
      }

      if (!isDuplicate) {
        totalSetsCount += validSets.length;
      }

      resolvedExercises.push({
        inputName: exName || matched?.name || exId || 'Custom Exercise',
        matchedExercise: matched,
        sets: validSets,
      });
    }

    if (resolvedExercises.length === 0) {
      return { ok: false, error: `Workout "${name}" (${date}) has no valid working sets.` };
    }

    resolvedWorkouts.push({
      date,
      name,
      durationMinutes: dur,
      notes,
      matchedRoutineId: routineByNormName.get(normName(name)),
      isDuplicate,
      exercises: resolvedExercises,
    });
  }

  return {
    ok: true,
    preview: {
      totalWorkouts: resolvedWorkouts.length,
      newWorkoutsCount,
      skippedDuplicatesCount,
      totalSetsCount,
      matchedExercisesCount: matchedUnique.size,
      newCustomExercises: Array.from(newCustomSet),
      resolvedWorkouts,
    },
  };
}

export async function applyHistoryImport(
  preview: HistoryImportPreview
): Promise<{ importedWorkouts: number; importedSets: number; createdExercises: number }> {
  await saveLocalAutoSnapshot('pre-history');

  const createdByNorm = new Map<string, Exercise>();
  let createdExercises = 0;

  for (const customName of preview.newCustomExercises) {
    const meta = inferExerciseMetadata(customName);
    const created = await ExerciseRepository.create({
      name: customName,
      category: meta.category,
      equipment: meta.equipment,
      movementPattern: meta.movementPattern,
      isCustom: true,
    });
    createdByNorm.set(normName(customName), created);
    createdExercises++;
  }

  let importedWorkouts = 0;
  let importedSets = 0;

  for (const w of preview.resolvedWorkouts) {
    if (w.isDuplicate) continue;

    // Anchor startTime at local noon so toLocalDateString always matches w.date across timezones
    const [y, m, d] = w.date.split('-').map((n) => parseInt(n, 10));
    const startDate = new Date(y, m - 1, d, 12, 0, 0);
    const endDate = new Date(startDate.getTime() + w.durationMinutes * 60 * 1000);

    const setLogs: Omit<SetLog, 'id' | 'workoutLogId'>[] = [];
    let totalVolume = 0;

    for (const ex of w.exercises) {
      const resolvedEx =
        ex.matchedExercise || createdByNorm.get(normName(ex.inputName));
      if (!resolvedEx) continue;

      ex.sets.forEach((s, idx) => {
        const e1rm = calculate1RM(s.weightKg, s.reps);
        totalVolume += calculateSetVolume(s.weightKg, s.reps);
        setLogs.push({
          exerciseId: resolvedEx.id,
          setNumber: idx + 1,
          setType: 'N',
          weight: s.weightKg,
          reps: s.reps,
          rpe: s.rpe,
          isCompleted: true,
          estimatedOneRepMax: e1rm,
          isPr: false,
        });
      });
    }

    if (setLogs.length === 0) continue;

    await WorkoutLogRepository.save({
      routineId: w.matchedRoutineId,
      name: w.name,
      startTime: startDate.toISOString(),
      endTime: endDate.toISOString(),
      durationMinutes: w.durationMinutes,
      totalVolume: Math.round(totalVolume * 10) / 10,
      totalSets: setLogs.length,
      prCount: 0,
      notes: w.notes,
      rating: 5,
      sets: setLogs,
    });

    importedWorkouts++;
    importedSets += setLogs.length;
  }

  ExerciseRepository.invalidateCache();
  await PRRepository.rebuildAllFromLogs();
  syncBerzerkWidgets().catch(() => {});

  return { importedWorkouts, importedSets, createdExercises };
}
