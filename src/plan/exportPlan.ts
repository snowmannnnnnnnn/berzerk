import { Platform } from 'react-native';
import { PlanRepository } from '../database/repositories/planRepository';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { CycleRepository } from '../database/repositories/cycleRepository';
import { hasWeeklySchedule } from '../utils/scheduleProjection';
import { PlanDaySpec, PlanExerciseDefinition, PlanFileV1 } from './planTypes';

export async function exportActivePlan(): Promise<PlanFileV1 | null> {
  const activePlan = await PlanRepository.getActivePlan();
  const routines = await RoutineRepository.getAll(false);
  if (routines.length === 0 && !activePlan) {
    return null;
  }

  const cycle = await CycleRepository.getCycle();
  const weeklySchedule = await CycleRepository.getWeeklySchedule();
  const restRules = await CycleRepository.getRestRules();
  const deloads = await CycleRepository.getDeloads();

  const orderedRoutines = await CycleRepository.getOrderedCycleRoutines();
  const exerciseMap = new Map<string, PlanExerciseDefinition>();

  const days: PlanDaySpec[] = orderedRoutines.map((r) => ({
    id: r.id,
    name: r.name,
    ...(r.description ? { description: r.description } : {}),
    exercises: (r.exercises || []).map((re) => {
      if (re.exercise && !exerciseMap.has(re.exercise.id)) {
        exerciseMap.set(re.exercise.id, {
          id: re.exercise.id,
          name: re.exercise.name,
          muscle: re.exercise.category,
          equipment: re.exercise.equipment,
          ...(re.exercise.secondaryMuscles ? { secondaryMuscles: re.exercise.secondaryMuscles } : {}),
          ...(re.exercise.movementPattern ? { movementPattern: re.exercise.movementPattern } : {}),
          ...(re.exercise.instructions ? { instructions: re.exercise.instructions } : {}),
        });
      }

      const workingSets = (re.sets || []).filter((s) => s.setType !== 'W');
      const sets =
        workingSets.length > 0
          ? workingSets.map((s) => ({
              reps: (s.repsMin === s.repsMax ? s.repsMin : [s.repsMin, s.repsMax]) as number | [number, number],
              ...(s.weightKg !== undefined && s.weightKg !== null ? { weightKg: s.weightKg } : {}),
            }))
          : Array.from({ length: Math.max(1, re.targetSets || 3) }, () => ({
              reps: (re.targetRepsMin === re.targetRepsMax
                ? re.targetRepsMin
                : [re.targetRepsMin, re.targetRepsMax]) as number | [number, number],
            }));

      return {
        exerciseId: re.exerciseId,
        ...(re.model ? { model: re.model } : {}),
        restSeconds: re.restSeconds,
        sets,
        ...(re.notes ? { notes: re.notes } : {}),
      };
    }),
  }));

  const effectiveCycle = cycle.length > 0 ? cycle : days.map((d) => d.id);

  return {
    $schema: './berzerk-plan.schema.json',
    formatVersion: 1,
    plan: {
      id: activePlan?.id || 'custom-plan',
      name: activePlan?.name || 'Custom Plan',
      ...(activePlan?.startDate ? { startDate: activePlan.startDate } : {}),
      ...(activePlan?.endDate ? { endDate: activePlan.endDate } : {}),
      ...(activePlan?.durationWeeks ? { durationWeeks: activePlan.durationWeeks } : {}),
      ...(activePlan?.notes ? { notes: activePlan.notes } : {}),
    },
    cycle: effectiveCycle,
    ...(hasWeeklySchedule(weeklySchedule) ? { weeklySchedule } : {}),
    restRules,
    deloads,
    exercises: Array.from(exerciseMap.values()),
    days,
  };
}

export async function downloadOrSharePlanFile(plan: PlanFileV1): Promise<{ ok: boolean; message: string }> {
  const jsonText = JSON.stringify(plan, null, 2);
  const filename = `${plan.plan.id}.plan.json`;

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
  const fileUri = file.uri;

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return { ok: false, message: `Saved to ${fileUri} (sharing unavailable on this device).` };
  }

  await Sharing.shareAsync(fileUri, {
    mimeType: 'application/json',
    dialogTitle: `Export ${plan.plan.name}`,
    UTI: 'public.json',
  });
  return { ok: true, message: `Exported ${filename}` };
}
