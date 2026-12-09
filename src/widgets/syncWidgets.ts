import { Platform } from 'react-native';
import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import { CycleRepository, NextUpResult } from '../database/repositories/cycleRepository';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { PlanRepository } from '../database/repositories/planRepository';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { Colors } from '../theme/colors';
import {
  addDays,
  getTodayDateString,
  getWeekDates,
  parseLocalDate,
  toLocalDateString,
} from '../utils/dateUtils';
import { formatVolume } from '../utils/prCalculator';
import { formatRestShort } from '../utils/restRules';
import { getGroupName, getGroupStyle } from '../utils/workoutGroups';
import { getWeekdayKey, hasWeeklySchedule, projectScheduleForDate } from '../utils/scheduleProjection';
import { BerzerkWidgetSnapshot, WidgetExercisePreview } from './widgetTypes';
import { Routine, RoutineExercise, WorkoutLog } from '../types';
import { WeeklySchedule } from '../plan/planTypes';

function computeWeekLabel(
  startDate?: string,
  durationWeeks?: number,
  todayStr?: string
): string {
  if (!startDate || !durationWeeks || durationWeeks <= 0) {
    return durationWeeks && durationWeeks > 0 ? `Wk 1/${durationWeeks}` : '';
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

function formatCompactVolume(kg: number): string {
  if (kg >= 1000) {
    return `${(kg / 1000).toFixed(1)}k kg`;
  }
  return formatVolume(kg);
}

function buildRoutinePreviews(
  routine: Routine,
  exerciseNameMap: Map<string, string>
): { previews: WidgetExercisePreview[]; totalWorkingSets: number } {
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
  return { previews, totalWorkingSets };
}

function buildWorkoutOrRestSnapshot(params: {
  targetDateStr: string;
  nextUp: NextUpResult;
  projectedRoutine?: Routine | null;
  projectedRest?: boolean;
  cycleTotal: number;
  completedInCycle: number;
  cycleDots: boolean[];
  weeklySchedule: WeeklySchedule | null;
  weekLabel: string;
  isDeload: boolean;
  exerciseNameMap: Map<string, string>;
}): BerzerkWidgetSnapshot {
  const {
    targetDateStr,
    nextUp,
    projectedRoutine,
    projectedRest,
    cycleTotal,
    completedInCycle,
    cycleDots,
    weeklySchedule,
    weekLabel,
    isDeload,
    exerciseNameMap,
  } = params;

  const pinnedLabel = hasWeeklySchedule(weeklySchedule)
    ? getWeekdayKey(targetDateStr).toUpperCase()
    : null;

  if (projectedRest || (!projectedRoutine && nextUp?.kind === 'rest')) {
    const nextName =
      nextUp?.kind === 'rest'
        ? nextUp.nextWorkoutAfterRest?.name || 'Next Cycle'
        : 'Next Cycle';
    return {
      dayLabel: pinnedLabel || (nextUp ? `DAY ${nextUp.pointer + 1}` : 'REST'),
      title: 'REST DAY',
      badge: 'REST',
      accentHex: Colors.sky,
      weekLabel,
      cycleCompleted: completedInCycle,
      cycleTotal,
      cycleDots,
      isRestDay: true,
      isDeload,
      isCompletedToday: false,
      completedSummary: '',
      completedDurationLabel: '',
      tomorrowLabel: '',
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
          detail: 'Open BERZERK anytime to skip rest',
          restLabel: 'Next',
        },
      ],
      routineId: nextUp?.kind === 'rest' ? nextUp.nextWorkoutAfterRest?.id || '' : '',
      deepLinkUrl: 'berzerk://home',
    };
  }

  const routine = projectedRoutine || (nextUp?.kind === 'workout' ? nextUp.routine : null);
  if (!routine) {
    return {
      dayLabel: 'NO PLAN',
      title: 'NO ACTIVE PLAN',
      badge: 'PLAN',
      accentHex: Colors.primary,
      weekLabel,
      cycleCompleted: 0,
      cycleTotal,
      cycleDots,
      isRestDay: true,
      isDeload: false,
      isCompletedToday: false,
      completedSummary: '',
      completedDurationLabel: '',
      tomorrowLabel: '',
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

  const group = getGroupName(routine.name);
  const grpStyle = getGroupStyle(group);
  const { previews, totalWorkingSets } = buildRoutinePreviews(routine, exerciseNameMap);

  return {
    dayLabel: pinnedLabel || (nextUp ? `DAY ${nextUp.pointer + 1}` : 'NEXT'),
    title: routine.name.toUpperCase(),
    badge: isDeload ? 'DELOAD' : group.toUpperCase(),
    accentHex: isDeload ? Colors.sky : grpStyle.color,
    weekLabel,
    cycleCompleted: completedInCycle,
    cycleTotal,
    cycleDots,
    isRestDay: false,
    isDeload,
    isCompletedToday: false,
    completedSummary: '',
    completedDurationLabel: '',
    tomorrowLabel: '',
    exerciseCount: (routine.exercises || []).length,
    totalWorkingSets,
    exercises: previews.slice(0, 4),
    routineId: routine.id,
    deepLinkUrl: 'berzerk://home',
  };
}

function buildCompletedTodaySnapshot(params: {
  todayLogs: WorkoutLog[];
  tomorrowRoutine: Routine | null;
  tomorrowIsRest: boolean;
  cycleTotal: number;
  completedInCycle: number;
  cycleDots: boolean[];
  weekLabel: string;
  isDeload: boolean;
  exerciseNameMap: Map<string, string>;
}): BerzerkWidgetSnapshot {
  const {
    todayLogs,
    tomorrowRoutine,
    tomorrowIsRest,
    cycleTotal,
    completedInCycle,
    cycleDots,
    weekLabel,
    isDeload,
    exerciseNameMap,
  } = params;

  const primaryLog = todayLogs[0];
  const totalVol = todayLogs.reduce((acc, l) => acc + (l.totalVolume || 0), 0);
  const totalSets = todayLogs.reduce((acc, l) => acc + (l.totalSets || 0), 0);
  const totalPrs = todayLogs.reduce((acc, l) => acc + (l.prCount || 0), 0);
  const totalMins = todayLogs.reduce((acc, l) => acc + (l.durationMinutes || 0), 0);

  const volStr = formatCompactVolume(totalVol);
  const completedSummary =
    totalPrs > 0
      ? `${volStr} · ${totalPrs} PR${totalPrs === 1 ? '' : 's'}`
      : `${volStr} · ${totalSets} set${totalSets === 1 ? '' : 's'}`;
  const completedDurationLabel = totalMins > 0 ? `${totalMins} min` : '';

  const tomorrowLabel = tomorrowRoutine
    ? `Tomorrow: ${tomorrowRoutine.name}`
    : tomorrowIsRest
    ? 'Tomorrow: Rest Day'
    : 'Cycle updated';

  const summaryRows: WidgetExercisePreview[] = [
    {
      name: `Session Complete · ${primaryLog.name}`,
      detail: `${volStr} volume · ${totalSets} working sets${totalPrs > 0 ? ` · ${totalPrs} PR${totalPrs === 1 ? '' : 's'}` : ''}`,
      restLabel: completedDurationLabel || 'Done ✓',
    },
  ];

  if (tomorrowRoutine) {
    const { previews, totalWorkingSets } = buildRoutinePreviews(tomorrowRoutine, exerciseNameMap);
    summaryRows.push({
      name: `Tomorrow · ${tomorrowRoutine.name}`,
      detail: `${(tomorrowRoutine.exercises || []).length} ex · ${totalWorkingSets} sets`,
      restLabel: 'Next',
    });
    for (const p of previews.slice(0, 2)) {
      summaryRows.push(p);
    }
  } else if (tomorrowIsRest) {
    summaryRows.push({
      name: 'Tomorrow · Rest & Recovery',
      detail: 'Scheduled recovery day in your rotation',
      restLabel: 'Rest',
    });
  }

  return {
    dayLabel: 'DONE TODAY',
    title: primaryLog.name.toUpperCase(),
    badge: 'DONE ✓',
    accentHex: Colors.success,
    weekLabel,
    cycleCompleted: Math.min(cycleTotal, completedInCycle),
    cycleTotal,
    cycleDots,
    isRestDay: false,
    isDeload,
    isCompletedToday: true,
    completedSummary,
    completedDurationLabel,
    tomorrowLabel,
    exerciseCount: todayLogs.length,
    totalWorkingSets: totalSets,
    exercises: summaryRows.slice(0, 4),
    routineId: primaryLog.routineId || '',
    deepLinkUrl: 'berzerk://home',
  };
}

export async function buildWidgetTimeline(): Promise<{
  todaySnapshot: BerzerkWidgetSnapshot;
  tomorrowSnapshot?: BerzerkWidgetSnapshot;
  tomorrowMidnight?: Date;
}> {
  const todayStr = getTodayDateString();
  const tomorrowStr = addDays(todayStr, 1);
  const weekDays = getWeekDates(todayStr);

  const [
    nextUp,
    cycle,
    pointer,
    weeklySchedule,
    activeDeload,
    tomorrowDeload,
    activePlan,
    exerciseNameMap,
    weekLogs,
    todayLogs,
    allRoutines,
  ] = await Promise.all([
    CycleRepository.getNextUp(),
    CycleRepository.getCycle(),
    CycleRepository.getPointer(),
    CycleRepository.getWeeklySchedule(),
    CycleRepository.getActiveDeload(todayStr),
    CycleRepository.getActiveDeload(tomorrowStr),
    PlanRepository.getActivePlan(),
    ExerciseRepository.getNameMap(),
    WorkoutLogRepository.getLogsBetween(weekDays[0].dateString, weekDays[6].dateString),
    WorkoutLogRepository.getLogsForDate(todayStr),
    RoutineRepository.getAll(false),
  ]);

  const routineMap = new Map(allRoutines.map((r) => [r.id, r]));
  const loggedDates = new Set(
    weekLogs.map((l) => toLocalDateString(new Date(l.startTime)))
  );
  const cycleDots = weekDays.map((day) => loggedDates.has(day.dateString));

  const workoutSlotsTotal = Math.max(1, cycle.filter((slot) => slot !== 'rest').length || 6);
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

  // If a workout was already completed today, celebrate today's session & schedule midnight flip to tomorrow!
  if (todayLogs.length > 0) {
    const projectedTomorrow = projectScheduleForDate({
      targetDate: tomorrowStr,
      todayStr,
      hasCompletedToday: true,
      cycle,
      pointer,
      routineMap,
      endDate: activePlan?.endDate,
      weeklySchedule,
    });

    const tomorrowRoutine =
      projectedTomorrow?.kind === 'workout'
        ? projectedTomorrow.routine
        : nextUp?.kind === 'workout'
        ? nextUp.routine
        : null;
    const tomorrowIsRest =
      projectedTomorrow?.kind === 'rest' || (!tomorrowRoutine && nextUp?.kind === 'rest');

    const todaySnapshot = buildCompletedTodaySnapshot({
      todayLogs,
      tomorrowRoutine,
      tomorrowIsRest,
      cycleTotal: workoutSlotsTotal,
      completedInCycle: Math.max(1, completedInCycle),
      cycleDots,
      weekLabel,
      isDeload,
      exerciseNameMap,
    });

    const tomorrowWeekLabel = computeWeekLabel(
      activePlan?.startDate,
      activePlan?.durationWeeks,
      tomorrowStr
    );
    const tomorrowWeekDays = getWeekDates(tomorrowStr);
    const tomorrowDots = tomorrowWeekDays.map((day) => loggedDates.has(day.dateString));

    const tomorrowSnapshot = buildWorkoutOrRestSnapshot({
      targetDateStr: tomorrowStr,
      nextUp,
      projectedRoutine: tomorrowRoutine,
      projectedRest: tomorrowIsRest,
      cycleTotal: workoutSlotsTotal,
      completedInCycle,
      cycleDots: tomorrowDots,
      weeklySchedule,
      weekLabel: tomorrowWeekLabel,
      isDeload: Boolean(tomorrowDeload),
      exerciseNameMap,
    });

    const now = new Date();
    const tomorrowMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      2
    );

    return { todaySnapshot, tomorrowSnapshot, tomorrowMidnight };
  }

  const todaySnapshot = buildWorkoutOrRestSnapshot({
    targetDateStr: todayStr,
    nextUp,
    cycleTotal: workoutSlotsTotal,
    completedInCycle,
    cycleDots,
    weeklySchedule,
    weekLabel,
    isDeload,
    exerciseNameMap,
  });

  return { todaySnapshot };
}

export async function buildWidgetSnapshot(): Promise<BerzerkWidgetSnapshot> {
  const { todaySnapshot } = await buildWidgetTimeline();
  return todaySnapshot;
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

    const { todaySnapshot, tomorrowSnapshot, tomorrowMidnight } = await buildWidgetTimeline();
    const cleanToday = sanitizeForPlist(todaySnapshot);
    const { BerzerkNextUpWidget } = require('./BerzerkNextUpWidget') as typeof import('./BerzerkNextUpWidget');

    if (tomorrowSnapshot && tomorrowMidnight && typeof BerzerkNextUpWidget.updateTimeline === 'function') {
      const cleanTomorrow = sanitizeForPlist(tomorrowSnapshot);
      BerzerkNextUpWidget.updateTimeline([
        { date: new Date(), props: cleanToday },
        { date: tomorrowMidnight, props: cleanTomorrow },
      ]);
    } else {
      BerzerkNextUpWidget.updateSnapshot(cleanToday);
    }
  } catch {
    // WidgetKit sync must never interrupt app flows (e.g., Expo Go or Web).
  }
}
