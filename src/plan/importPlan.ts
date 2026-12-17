import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../database/db';
import { DeloadWindow, Exercise, PlanMeta, Routine, RoutineExercise, RoutineSet, WorkoutLog } from '../types';
import { PlanFileV1, WeeklySchedule } from './planTypes';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { PlanRepository } from '../database/repositories/planRepository';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import {
  PLAN_SCHEDULE_PREFIX,
  SETTINGS_KEYS,
  StoredPlanScheduleSnapshot,
} from '../database/repositories/cycleRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { DEFAULT_REST_RULES, getMinWorkingReps, resolveRestSeconds } from '../utils/restRules';
import { getGroupName, getGroupStyle } from '../utils/workoutGroups';
import { getTodayDateString } from '../utils/dateUtils';
import { getWeekdayKey, hasWeeklySchedule } from '../utils/scheduleProjection';
import { matchCatalogExercise } from './matchCatalogExercise';

export interface ImportPreviewSummary {
  planId: string;
  planName: string;
  isUpdate: boolean;
  daysToAdd: string[];
  daysToUpdate: string[];
  daysToArchive: string[];
  newExercisesCount: number;
  updatedExercisesCount: number;
  cycleLength: number;
  restDaysInCycle: number;
  deloadCount: number;
  hasWeeklySchedule: boolean;
}

export async function previewImport(planFile: PlanFileV1): Promise<ImportPreviewSummary> {
  const existingExercises = await ExerciseRepository.getAll();

  const activePlan = await PlanRepository.getActivePlan();
  const isUpdate = activePlan?.id === planFile.plan.id;

  const allRoutines = await RoutineRepository.getAll(true);
  const activeRoutines = allRoutines.filter((r) => !r.isArchived);
  const existingRoutineIds = new Set(allRoutines.map((r) => r.id));

  const incomingDayIds = new Set(planFile.days.map((d) => d.id));
  const daysToAdd: string[] = [];
  const daysToUpdate: string[] = [];

  for (const d of planFile.days) {
    if (existingRoutineIds.has(d.id)) {
      daysToUpdate.push(d.name);
    } else {
      daysToAdd.push(d.name);
    }
  }

  const daysToArchive = activeRoutines
    .filter((r) => !incomingDayIds.has(r.id))
    .map((r) => r.name);

  let newExercisesCount = 0;
  let updatedExercisesCount = 0;
  for (const ex of planFile.exercises) {
    const matched = matchCatalogExercise(ex, existingExercises);
    if (matched) updatedExercisesCount++;
    else newExercisesCount++;
  }

  const restDaysInCycle = planFile.cycle.filter((c) => c === 'rest').length;

  return {
    planId: planFile.plan.id,
    planName: planFile.plan.name,
    isUpdate,
    daysToAdd,
    daysToUpdate,
    daysToArchive,
    newExercisesCount,
    updatedExercisesCount,
    cycleLength: planFile.cycle.length,
    restDaysInCycle,
    deloadCount: planFile.deloads?.length || 0,
    hasWeeklySchedule: hasWeeklySchedule(planFile.weeklySchedule),
  };
}

function toSqliteText(val: unknown, sep = ', '): string | null {
  if (val === undefined || val === null) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (Array.isArray(val)) {
    const parts = val
      .filter((item) => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean')
      .map((item) => String(item).trim())
      .filter((s) => s.length > 0);
    return parts.length > 0 ? parts.join(sep) : null;
  }
  if (typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  return null;
}

export async function applyImport(planFile: PlanFileV1): Promise<void> {
  const now = new Date().toISOString();
  const restRules = planFile.restRules || DEFAULT_REST_RULES;
  const deloads = (planFile.deloads || []).map((d) => ({
    from: d.from,
    to: d.to,
    setsMultiplier: d.setsMultiplier ?? 0.5,
    weightMultiplier: d.weightMultiplier ?? 0.9,
    note: d.note,
  }));

  const prevActivePlanId = await SettingsRepository.get(SETTINGS_KEYS.ACTIVE_PLAN_ID);
  const prevPointerRaw = await SettingsRepository.get(SETTINGS_KEYS.CYCLE_POINTER);
  const prevPointer = prevPointerRaw ? parseInt(prevPointerRaw, 10) : 0;

  const incomingDayIds = new Set(planFile.days.map((d) => d.id));
  const logs = await WorkoutLogRepository.getAll();
  const loggedRoutineIds = new Set(logs.map((l) => l.routineId).filter(Boolean) as string[]);

  const newPlanMeta: PlanMeta = {
    id: planFile.plan.id,
    name: planFile.plan.name,
    startDate: planFile.plan.startDate,
    endDate: planFile.plan.endDate,
    durationWeeks: planFile.plan.durationWeeks,
    notes: planFile.plan.notes,
    isActive: true,
    importedAt: now,
  };

  if (Platform.OS === 'web') {
    // 1. Match imported exercises against existing catalog before creating custom entries
    const exJson = await AsyncStorage.getItem(WEB_STORAGE_KEYS.EXERCISES);
    const exList: Exercise[] = exJson ? JSON.parse(exJson) : [];
    const exMap = new Map(exList.map((e) => [e.id, e]));
    const idRemap = new Map<string, string>();

    for (const def of planFile.exercises) {
      const matched = matchCatalogExercise(def, Array.from(exMap.values()));
      if (matched) {
        idRemap.set(def.id, matched.id);
        // Never overwrite built-in catalog identity or mark it custom; only backfill missing metadata
        if (matched.isCustom) {
          exMap.set(matched.id, {
            ...matched,
            name: def.name,
            category: def.muscle,
            equipment: def.equipment,
            secondaryMuscles: def.secondaryMuscles ?? matched.secondaryMuscles,
            movementPattern: def.movementPattern ?? matched.movementPattern,
            instructions: def.instructions ?? matched.instructions,
          });
        }
      } else {
        idRemap.set(def.id, def.id);
        exMap.set(def.id, {
          id: def.id,
          name: def.name,
          category: def.muscle,
          equipment: def.equipment,
          secondaryMuscles: def.secondaryMuscles,
          movementPattern: def.movementPattern,
          instructions: def.instructions,
          isCustom: true,
          createdAt: now,
        });
      }
    }
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.EXERCISES, JSON.stringify(Array.from(exMap.values())));

    // 2. Upsert & archive routines (preserving per-exercise rest times)
    const rJson = await AsyncStorage.getItem(WEB_STORAGE_KEYS.ROUTINES);
    let routines: Routine[] = rJson ? JSON.parse(rJson) : [];
    // Remove unlogged routines that do not belong to any plan (legacy leftovers) or aren't in this import
    routines = routines.filter((r) => {
      if (incomingDayIds.has(r.id)) return true;
      if (!r.planId && !loggedRoutineIds.has(r.id)) return false;
      return true;
    });
    const rMap = new Map(routines.map((r) => [r.id, r]));

    // Archive active routines not in incoming days
    for (const [id, r] of rMap.entries()) {
      if (!incomingDayIds.has(id)) {
        rMap.set(id, { ...r, isArchived: true });
      }
    }

    for (const day of planFile.days) {
      const existing = rMap.get(day.id);
      const prevRestByExId = new Map<string, number>();
      for (const prevRe of existing?.exercises || []) {
        if (prevRe.restSeconds && prevRe.restSeconds > 0) {
          prevRestByExId.set(prevRe.exerciseId, prevRe.restSeconds);
        }
      }
      const group = getGroupName(day.name);
      const groupStyle = getGroupStyle(group);

      const routineExercises: RoutineExercise[] = day.exercises.map((exRef, exIdx) => {
        const reId = `re_${day.id}_${exIdx}`;
        const resolvedExerciseId = idRemap.get(exRef.exerciseId) || exRef.exerciseId;
        const workingSpecs = exRef.sets.filter((s) => s.type !== 'W');
        const effectiveSpecs = workingSpecs.length > 0 ? workingSpecs : exRef.sets;
        const sets: RoutineSet[] = effectiveSpecs.map((s, sIdx) => {
          const repsMin = Array.isArray(s.reps) ? s.reps[0] : s.reps;
          const repsMax = Array.isArray(s.reps) ? s.reps[1] : s.reps;
          return {
            id: `rset_${reId}_${sIdx + 1}`,
            routineExerciseId: reId,
            setNumber: sIdx + 1,
            setType: 'N',
            repsMin,
            repsMax,
            weightKg: s.weightKg,
          };
        });
        const minWorkingReps = getMinWorkingReps(sets);
        const explicitOrSavedRest =
          typeof exRef.restSeconds === 'number' && exRef.restSeconds > 0
            ? exRef.restSeconds
            : prevRestByExId.get(resolvedExerciseId) ?? prevRestByExId.get(exRef.exerciseId);
        const restSeconds = resolveRestSeconds({
          explicitRestSeconds: explicitOrSavedRest,
          workingSetsMinReps: minWorkingReps,
          restRules,
        });

        return {
          id: reId,
          routineId: day.id,
          exerciseId: resolvedExerciseId,
          orderIndex: exIdx,
          targetSets: Math.max(1, sets.length),
          targetRepsMin: Math.min(...sets.map((s) => s.repsMin)),
          targetRepsMax: Math.max(...sets.map((s) => s.repsMax)),
          restSeconds,
          model: exRef.model,
          notes: exRef.notes,
          sets,
        };
      });

      rMap.set(day.id, {
        id: day.id,
        planId: planFile.plan.id,
        isArchived: false,
        name: day.name,
        description: day.description,
        colorHex: groupStyle.color,
        targetSplit: group,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        exercises: routineExercises,
      });
    }

    await AsyncStorage.setItem(WEB_STORAGE_KEYS.ROUTINES, JSON.stringify(Array.from(rMap.values())));
  } else {
    const db = getDB();
    if (db) {
      db.withTransactionSync(() => {
        // 1. Match imported exercises against existing catalog before inserting custom entries
        const existingExercisesRaw = db.getAllSync<any>(`SELECT * FROM exercises;`);
        const existingExercises: Exercise[] = existingExercisesRaw.map((row) => ({
          ...row,
          isCustom: Boolean(row.isCustom),
        }));
        const idRemap = new Map<string, string>();

        for (const def of planFile.exercises) {
          const secondaryMuscles = toSqliteText(def.secondaryMuscles, ', ');
          const movementPattern = toSqliteText(def.movementPattern, ' ');
          const instructions = toSqliteText(def.instructions, '\n');
          const matched = matchCatalogExercise(def, existingExercises);
          if (matched) {
            idRemap.set(def.id, matched.id);
            if (matched.isCustom) {
              // Intentionally preserve personalNote across plan updates/re-imports
              db.runSync(
                `UPDATE exercises SET name = ?, category = ?, equipment = ?,
                 secondaryMuscles = COALESCE(?, secondaryMuscles),
                 movementPattern = COALESCE(?, movementPattern),
                 instructions = COALESCE(?, instructions)
                 WHERE id = ?;`,
                [
                  def.name,
                  def.muscle,
                  def.equipment,
                  secondaryMuscles,
                  movementPattern,
                  instructions,
                  matched.id,
                ]
              );
            }
          } else {
            idRemap.set(def.id, def.id);
            db.runSync(
              `INSERT INTO exercises (id, name, category, secondaryMuscles, movementPattern, equipment, instructions, isCustom, createdAt)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET
                 name = excluded.name,
                 category = excluded.category,
                 secondaryMuscles = COALESCE(excluded.secondaryMuscles, exercises.secondaryMuscles),
                 movementPattern = COALESCE(excluded.movementPattern, exercises.movementPattern),
                 equipment = excluded.equipment,
                 instructions = COALESCE(excluded.instructions, exercises.instructions);`,
              [
                def.id,
                def.name,
                def.muscle,
                secondaryMuscles,
                movementPattern,
                def.equipment,
                instructions,
                1,
                now,
              ]
            );
            existingExercises.push({
              id: def.id,
              name: def.name,
              category: def.muscle,
              equipment: def.equipment,
              secondaryMuscles: secondaryMuscles || undefined,
              movementPattern: (movementPattern as Exercise['movementPattern']) || undefined,
              instructions: instructions || undefined,
              isCustom: true,
              createdAt: now,
            });
          }
        }

        // 2. Clean up unlogged planless routines and archive remaining ones not in incoming days
        const existingRoutines = db.getAllSync<Routine>(`SELECT * FROM routines;`);
        for (const r of existingRoutines) {
          if (incomingDayIds.has(r.id)) continue;
          if (!r.planId && !loggedRoutineIds.has(r.id)) {
            db.runSync(`DELETE FROM routines WHERE id = ?;`, [r.id]);
          } else {
            db.runSync(`UPDATE routines SET isArchived = 1 WHERE id = ?;`, [r.id]);
          }
        }

        // 3. Upsert days, routine_exercises, and routine_sets
        for (const day of planFile.days) {
          const existing = db.getFirstSync<Routine>(`SELECT * FROM routines WHERE id = ?;`, [day.id]);
          const group = getGroupName(day.name);
          const groupStyle = getGroupStyle(group);

          // Read existing per-exercise rest times before replacing routine_exercises
          const prevRestRows = db.getAllSync<{ exerciseId: string; restSeconds: number }>(
            `SELECT exerciseId, restSeconds FROM routine_exercises WHERE routineId = ?;`,
            [day.id]
          );
          const prevRestByExId = new Map<string, number>();
          for (const row of prevRestRows) {
            if (row.restSeconds && row.restSeconds > 0) {
              prevRestByExId.set(row.exerciseId, row.restSeconds);
            }
          }

          // Use ON CONFLICT DO UPDATE (instead of INSERT OR REPLACE) so existing
          // calendar_schedules foreign-key references are not nullified on re-import.
          db.runSync(
            `INSERT INTO routines (id, planId, isArchived, name, description, colorHex, targetSplit, createdAt, updatedAt)
             VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET
               planId = excluded.planId,
               isArchived = 0,
               name = excluded.name,
               description = excluded.description,
               colorHex = excluded.colorHex,
               targetSplit = excluded.targetSplit,
               updatedAt = excluded.updatedAt;`,
            [
              day.id,
              planFile.plan.id,
              day.name,
              toSqliteText(day.description, ' '),
              groupStyle.color,
              group,
              existing?.createdAt || now,
              now,
            ]
          );

          db.runSync(`DELETE FROM routine_exercises WHERE routineId = ?;`, [day.id]);

          day.exercises.forEach((exRef, exIdx) => {
            const reId = `re_${day.id}_${exIdx}`;
            const resolvedExerciseId = idRemap.get(exRef.exerciseId) || exRef.exerciseId;
            const workingSpecs = exRef.sets.filter((s) => s.type !== 'W');
            const effectiveSpecs = workingSpecs.length > 0 ? workingSpecs : exRef.sets;
            const expandedSets = effectiveSpecs.map((s, sIdx) => ({
              id: `rset_${reId}_${sIdx + 1}`,
              setNumber: sIdx + 1,
              setType: 'N' as const,
              repsMin: Array.isArray(s.reps) ? s.reps[0] : s.reps,
              repsMax: Array.isArray(s.reps) ? s.reps[1] : s.reps,
              weightKg: s.weightKg,
            }));

            const minWorkingReps = getMinWorkingReps(expandedSets);
            const explicitOrSavedRest =
              typeof exRef.restSeconds === 'number' && exRef.restSeconds > 0
                ? exRef.restSeconds
                : prevRestByExId.get(resolvedExerciseId) ?? prevRestByExId.get(exRef.exerciseId);
            const restSeconds = resolveRestSeconds({
              explicitRestSeconds: explicitOrSavedRest,
              workingSetsMinReps: minWorkingReps,
              restRules,
            });

            db.runSync(
              `INSERT OR REPLACE INTO routine_exercises (id, routineId, exerciseId, orderIndex, targetSets, targetRepsMin, targetRepsMax, targetRpe, restSeconds, model, notes)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
              [
                reId,
                day.id,
                resolvedExerciseId,
                exIdx,
                Math.max(1, expandedSets.length),
                Math.min(...expandedSets.map((s) => s.repsMin)),
                Math.max(...expandedSets.map((s) => s.repsMax)),
                null,
                restSeconds,
                toSqliteText(exRef.model, ' '),
                toSqliteText(exRef.notes, '\n'),
              ]
            );

            for (const s of expandedSets) {
              db.runSync(
                `INSERT OR REPLACE INTO routine_sets (id, routineExerciseId, setNumber, setType, repsMin, repsMax, weightKg)
                 VALUES (?, ?, ?, ?, ?, ?, ?);`,
                [s.id, reId, s.setNumber, s.setType, s.repsMin, s.repsMax, s.weightKg ?? null]
              );
            }
          });
        }
      });
    }
  }

  // 4. Snapshot outgoing active plan schedule before overwriting global settings
  const outgoingPlanId = prevActivePlanId || (await PlanRepository.getActivePlan())?.id;
  if (outgoingPlanId && outgoingPlanId !== planFile.plan.id) {
    const [outgoingCycle, outgoingWeekly, outgoingDeloads] = await Promise.all([
      SettingsRepository.getJSON<string[]>(SETTINGS_KEYS.CYCLE, []),
      SettingsRepository.getJSON<WeeklySchedule | null>(SETTINGS_KEYS.WEEKLY_SCHEDULE, null),
      SettingsRepository.getJSON<DeloadWindow[]>(SETTINGS_KEYS.DELOADS, []),
    ]);
    await SettingsRepository.setJSON(`${PLAN_SCHEDULE_PREFIX}${outgoingPlanId}`, {
      cycle: Array.isArray(outgoingCycle) ? outgoingCycle : [],
      weeklySchedule: hasWeeklySchedule(outgoingWeekly) ? outgoingWeekly : null,
      deloads: Array.isArray(outgoingDeloads) ? outgoingDeloads : [],
    } satisfies StoredPlanScheduleSnapshot);
  }

  // Activate new plan & save cycle / weeklySchedule / rules / deloads settings
  ExerciseRepository.invalidateCache();
  await PlanRepository.upsertAndActivate(newPlanMeta);
  await SettingsRepository.set(SETTINGS_KEYS.ACTIVE_PLAN_ID, planFile.plan.id);
  await SettingsRepository.setJSON(SETTINGS_KEYS.CYCLE, planFile.cycle);
  await SettingsRepository.setJSON(SETTINGS_KEYS.REST_RULES, restRules);
  await SettingsRepository.setJSON(SETTINGS_KEYS.DELOADS, deloads);

  let nextPointer =
    prevActivePlanId === planFile.plan.id && prevPointer >= 0 && prevPointer < planFile.cycle.length
      ? prevPointer
      : 0;

  if (hasWeeklySchedule(planFile.weeklySchedule)) {
    await SettingsRepository.setJSON(SETTINGS_KEYS.WEEKLY_SCHEDULE, planFile.weeklySchedule);
    const todaySlot = planFile.weeklySchedule[getWeekdayKey(getTodayDateString())];
    const alignedIdx = todaySlot ? planFile.cycle.indexOf(todaySlot) : planFile.cycle.indexOf('rest');
    nextPointer = alignedIdx >= 0 ? alignedIdx : 0;
  } else {
    await SettingsRepository.remove(SETTINGS_KEYS.WEEKLY_SCHEDULE);
  }

  // Persist per-plan schedule snapshot so switching between plans restores exact schedule
  const scheduleSnapshot: StoredPlanScheduleSnapshot = {
    cycle: planFile.cycle,
    weeklySchedule: hasWeeklySchedule(planFile.weeklySchedule) ? planFile.weeklySchedule : null,
    deloads,
  };
  await SettingsRepository.setJSON(`${PLAN_SCHEDULE_PREFIX}${planFile.plan.id}`, scheduleSnapshot);

  await SettingsRepository.set(SETTINGS_KEYS.CYCLE_POINTER, String(nextPointer));
  await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_REST_SHOWN_ON);
  await SettingsRepository.remove(SETTINGS_KEYS.CYCLE_MANUAL_OVERRIDE_DATE);
  await SettingsRepository.remove(SETTINGS_KEYS.DATE_OVERRIDES);

  try {
    const notifMod = require('../utils/notifications') as typeof import('../utils/notifications');
    notifMod.syncDailyWorkoutNotification().catch(() => {});
  } catch {
    // ignore
  }

  try {
    const widgetMod = require('../widgets/syncWidgets') as typeof import('../widgets/syncWidgets');
    widgetMod.syncBerzerkWidgets().catch(() => {});
  } catch {
    // ignore
  }
}
