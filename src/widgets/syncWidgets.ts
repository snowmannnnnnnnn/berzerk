import { Platform } from 'react-native';
import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import { CycleRepository } from '../database/repositories/cycleRepository';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { PlanRepository } from '../database/repositories/planRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { Colors } from '../theme/colors';
import {
  getTodayDateString,
  getWeekDates,
  parseLocalDate,
  toLocalDateString,
} from '../utils/dateUtils';
import { formatRestShort } from '../utils/restRules';
import { getGroupName, getGroupStyle } from '../utils/workoutGroups';
import { getWeekdayKey, hasWeeklySchedule } from '../utils/scheduleProjection';
import { BerzerkWidgetSnapshot, WidgetExercisePreview } from './widgetTypes';
import { RoutineExercise } from '../types';

function computeWeekLabel(
  startDate?: string,
  durationWeeks?: number,
  todayStr?: string
): string {
  if (!startDate || !durationWeeks || durationWeeks <= 0) {
    return durationWeeks && durationWeeks > 0 ? `Wk 1/${durationWeeks}` : 'BERZERK';
  }

  const start = parseLocalDate(startDate).getTime();
  const today = parseLocalDate(todayStr || getTodayDateString()).getTime();
  const diffDays = Math.max(0, Math.floor((today - start) / (1000 * 60 * 60 * 24)));
  const currentWeek = Math.min(durationWeeks, Math.max(1, Math.floor(diffDays / 7) + 1));
  return `Wk ${currentWeek}/${durationWeeks}`;
}

function formatExerciseDetail(ex: RoutineExercise): string {
  const workingSets = ex.sets ? ex.sets.filter((s) => s.setType !== 'W') : [];
  const count = workingSets.length > 0 ? workingSets.length : ex.targetSets || 3;

  const repLabels = workingSets.slice(0, 3).map((s) =>
    s.repsMin === s.repsMax ? `${s.repsMin}` : `${s.repsMin}-${s.repsMax}`
  );

  if (repLabels.length > 0) {
    const unique = Array.from(new Set(repLabels));
    const repText =
      unique.length === 1
        ? `${unique[0]} reps`
        : `${repLabels.join(', ')}${workingSets.length > 3 ? '…' : ''}`;
    return `${count} set${count === 1 ? '' : 's'} · ${repText}`;
  }

  const minR = ex.targetRepsMin || 8;
  const maxR = ex.targetRepsMax || minR;
  const range = minR === maxR ? `${minR}` : `${minR}-${maxR}`;
  return `${count} set${count === 1 ? '' : 's'} · ${range} reps`;
}

export async function buildWidgetSnapshot(): Promise<BerzerkWidgetSnapshot> {
  const todayStr = getTodayDateString();
  const weekDays = getWeekDates(todayStr);

  const [nextUp, cycle, pointer, weeklySchedule, activeDeload, activePlan, exercises, weekLogs] =
    await Promise.all([
      CycleRepository.getNextUp(),
      CycleRepository.getCycle(),
      CycleRepository.getPointer(),
      CycleRepository.getWeeklySchedule(),
      CycleRepository.getActiveDeload(todayStr),
      PlanRepository.getActivePlan(),
      ExerciseRepository.getAll(),
      WorkoutLogRepository.getLogsBetween(weekDays[0].dateString, weekDays[6].dateString),
    ]);

  const exerciseNameMap = new Map(exercises.map((e) => [e.id, e.name]));
  const loggedDates = new Set(
    weekLogs.map((l) => toLocalDateString(new Date(l.startTime)))
  );
  const cycleDots = weekDays.map((day) => loggedDates.has(day.dateString));

  const workoutSlotsTotal = cycle.filter((slot) => slot !== 'rest').length;
  const activePointer = nextUp ? nextUp.pointer : pointer;
  let completedInCycle = 0;
  for (let i = 0; i < Math.min(activePointer, cycle.length); i++) {
    if (cycle[i] !== 'rest') {
      completedInCycle += 1;
    }
  }

  const weekLabel = computeWeekLabel(
    activePlan?.startDate,
    activePlan?.durationWeeks,
    todayStr
  );
  const isDeload = Boolean(activeDeload);

  if (!nextUp) {
    return {
      dayLabel: 'NO PLAN',
      title: 'NO ACTIVE PLAN',
      badge: 'PLAN',
      accentHex: Colors.primary,
      weekLabel,
      cycleCompleted: 0,
      cycleTotal: Math.max(1, workoutSlotsTotal || 6),
      cycleDots,
      isRestDay: true,
      isDeload: false,
      exerciseCount: 0,
      totalWorkingSets: 0,
      exercises: [
        {
          name: 'Import a .plan.json routine',
          detail: 'Set up your weekly rotation in BERZERK',
          restLabel: 'Open',
        },
      ],
      routineId: '',
      deepLinkUrl: 'berzerk://home',
    };
  }

  const pinnedTodayLabel = hasWeeklySchedule(weeklySchedule)
    ? getWeekdayKey(todayStr).toUpperCase()
    : null;

  if (nextUp.kind === 'rest') {
    const nextName = nextUp.nextWorkoutAfterRest?.name || 'Next Cycle';
    return {
      dayLabel: pinnedTodayLabel || `DAY ${nextUp.pointer + 1}`,
      title: 'REST DAY',
      badge: 'REST',
      accentHex: Colors.sky,
      weekLabel,
      cycleCompleted: completedInCycle,
      cycleTotal: Math.max(1, workoutSlotsTotal || 6),
      cycleDots,
      isRestDay: true,
      isDeload,
      exerciseCount: 0,
      totalWorkingSets: 0,
      exercises: [
        {
          name: 'Scheduled Rest & Recovery',
          detail: 'No working sets due today',
          restLabel: 'Rest',
        },
        {
          name: `Up Next: ${nextName}`,
          detail: 'Tap Skip rest inside BERZERK anytime',
          restLabel: 'Next',
        },
      ],
      routineId: nextUp.nextWorkoutAfterRest?.id || '',
      deepLinkUrl: 'berzerk://home',
    };
  }

  const routine = nextUp.routine;
  const group = getGroupName(routine.name);
  const grpStyle = getGroupStyle(group);
  const routineExercises = routine.exercises || [];

  let totalWorkingSets = 0;
  const previews: WidgetExercisePreview[] = routineExercises.map((re) => {
    const workingSets = re.sets ? re.sets.filter((s) => s.setType !== 'W') : [];
    const setCount = workingSets.length > 0 ? workingSets.length : re.targetSets || 3;
    totalWorkingSets += setCount;

    return {
      name: exerciseNameMap.get(re.exerciseId) || re.exercise?.name || 'Exercise',
      detail: formatExerciseDetail(re),
      restLabel: formatRestShort(re.restSeconds || 90),
    };
  });

  return {
    dayLabel: pinnedTodayLabel || `DAY ${nextUp.pointer + 1}`,
    title: routine.name.toUpperCase(),
    badge: isDeload ? 'DELOAD' : group.toUpperCase(),
    accentHex: isDeload ? Colors.sky : grpStyle.color,
    weekLabel,
    cycleCompleted: completedInCycle,
    cycleTotal: Math.max(1, workoutSlotsTotal || 6),
    cycleDots,
    isRestDay: false,
    isDeload,
    exerciseCount: routineExercises.length,
    totalWorkingSets,
    exercises: previews.slice(0, 4),
    routineId: routine.id,
    deepLinkUrl: 'berzerk://start-next',
  };
}

/**
 * iOS UserDefaults rejects NSNull inside dictionaries/arrays with an uncaught
 * NSInvalidArgumentException. Recursively strip null/undefined before writing
 * any snapshot into ExpoWidgets / UserDefaults.
 */
function sanitizeForPlist<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== null && item !== undefined)
      .map((item) => sanitizeForPlist(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== null && v !== undefined) {
        out[k] = sanitizeForPlist(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function syncBerzerkWidgets(): Promise<void> {
  if (Platform.OS !== 'ios') return;

  try {
    if (isRunningInExpoGo()) return;
    if (!requireOptionalNativeModule('ExpoWidgets')) return;

    const snapshot = sanitizeForPlist(await buildWidgetSnapshot());
    const { BerzerkNextUpWidget } = require('./BerzerkNextUpWidget') as typeof import('./BerzerkNextUpWidget');
    BerzerkNextUpWidget.updateSnapshot(snapshot);
  } catch {
    // WidgetKit sync must never interrupt app flows (e.g., Expo Go or Web).
  }
}
