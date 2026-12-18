import { Platform } from 'react-native';
import { isRunningInExpoGo, requireOptionalNativeModule } from 'expo';
import { CycleRepository, NextUpResult } from '../database/repositories/cycleRepository';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { PlanRepository } from '../database/repositories/planRepository';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { PRRepository } from '../database/repositories/prRepository';
import { BodyMetricRepository } from '../database/repositories/bodyMetricRepository';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import {
  DEFAULT_PALETTE_ID,
  getPaletteById,
  PaletteId,
  ThemeColors,
} from '../theme/palettes';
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
import {
  DateOverrides,
  getWeekdayKey,
  hasWeeklySchedule,
  projectScheduleForDate,
  resolveEffectiveSlotForDate,
} from '../utils/scheduleProjection';
import { BerzerkWidgetSnapshot, WidgetExercisePreview } from './widgetTypes';
import { Routine, RoutineExercise, WorkoutLog } from '../types';
import { WeeklySchedule } from '../plan/planTypes';

interface SharedWidgetMetrics {
  weeklyVolumeLabel: string;
  weeklyVolumeDeltaLabel: string;
  weeklyVolumeDeltaPos: boolean;
  weeklySetsCount: number;
  weeklySetsLabel: string;
  weeklySetsDeltaLabel: string;
  weeklySetsDeltaPos: boolean;
  streakLabel: string;
  latestPrTitle: string;
  latestPrValue: string;
  fourthTileLabel: string;
  fourthTileValue: string;
  fourthTileSub: string;
  weekSplitLabels: string[];
  themeColors: ThemeColors;
}

function countLogCompletedSets(log: WorkoutLog): number {
  if (log.totalSets && log.totalSets > 0) return log.totalSets;
  return (log.sets || []).filter((s) => s.isCompleted).length;
}

function countRoutineWorkingSets(routine: Routine): number {
  return (routine.exercises || []).reduce((sum, re) => {
    const working = re.sets ? re.sets.filter((s) => s.setType !== 'W') : [];
    return sum + (working.length > 0 ? working.length : re.targetSets || 3);
  }, 0);
}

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

function shortenSplitTag(name: string): string {
  const grp = getGroupName(name);
  if (grp.length <= 5) return grp;
  return grp.slice(0, 4);
}

function buildWeekSplitLabels(params: {
  weekDays: { dateString: string }[];
  weekLogsByDate: Map<string, WorkoutLog[]>;
  todayStr: string;
  cycle: string[];
  pointer: number;
  weeklySchedule: WeeklySchedule | null;
  dateOverrides: DateOverrides;
  routineMap: Map<string, Routine>;
}): string[] {
  const {
    weekDays,
    weekLogsByDate,
    todayStr,
    cycle,
    pointer,
    weeklySchedule,
    dateOverrides,
    routineMap,
  } = params;

  return weekDays.map((day) => {
    const logs = weekLogsByDate.get(day.dateString);
    if (logs && logs.length > 0) {
      return shortenSplitTag(logs[0].name);
    }
    const slot = resolveEffectiveSlotForDate({
      targetDate: day.dateString,
      todayStr,
      cycle,
      pointer,
      weeklySchedule,
      dateOverrides,
    });
    if (!slot || slot === 'rest') return 'Rest';
    const r = routineMap.get(slot);
    return r ? shortenSplitTag(r.name) : 'Lift';
  });
}

function computeWeeklyStreak(weeklyTrend: { date: string; value: number }[]): number {
  let streak = 0;
  for (let i = weeklyTrend.length - 1; i >= 0; i--) {
    if (weeklyTrend[i].value > 0) {
      streak += 1;
    } else if (i === weeklyTrend.length - 1) {
      // Current week might not have a lift yet; check consecutive prior weeks
      continue;
    } else {
      break;
    }
  }
  return streak;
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
  metrics: SharedWidgetMetrics;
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
    metrics,
  } = params;

  const { themeColors } = metrics;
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
      accentHex: themeColors.telemetry,
      bgHex: themeColors.background,
      cardHex: themeColors.card,
      elevHex: themeColors.cardElevated,
      borderHex: themeColors.cardBorder,
      buttonTextHex: themeColors.buttonText,
      weekLabel,
      cycleCompleted: completedInCycle,
      cycleTotal,
      cycleDots,
      isRestDay: true,
      isDeload,
      isCompletedToday: false,
      completedSummary: '',
      completedDurationLabel: '',
      tomorrowLabel: `Up next: ${nextName}`,
      tomorrowShortLabel: `Next: ${nextName}`,
      sessionMetaLabel: `Recovery day · Next: ${nextName}`,
      weeklyVolumeLabel: metrics.weeklyVolumeLabel,
      weeklyVolumeDeltaLabel: metrics.weeklyVolumeDeltaLabel,
      weeklyVolumeDeltaPos: metrics.weeklyVolumeDeltaPos,
      weeklySetsCount: metrics.weeklySetsCount,
      weeklySetsLabel: metrics.weeklySetsLabel,
      weeklySetsDeltaLabel: metrics.weeklySetsDeltaLabel,
      weeklySetsDeltaPos: metrics.weeklySetsDeltaPos,
      todayPrCount: 0,
      streakLabel: metrics.streakLabel,
      latestPrTitle: metrics.latestPrTitle,
      latestPrValue: metrics.latestPrValue,
      fourthTileLabel: metrics.fourthTileLabel,
      fourthTileValue: metrics.fourthTileValue,
      fourthTileSub: metrics.fourthTileSub,
      weekSplitLabels: metrics.weekSplitLabels,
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
      accentHex: themeColors.primary,
      bgHex: themeColors.background,
      cardHex: themeColors.card,
      elevHex: themeColors.cardElevated,
      borderHex: themeColors.cardBorder,
      buttonTextHex: themeColors.buttonText,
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
      tomorrowShortLabel: '',
      sessionMetaLabel: 'Import a .plan.json routine in Settings',
      weeklyVolumeLabel: metrics.weeklyVolumeLabel,
      weeklyVolumeDeltaLabel: metrics.weeklyVolumeDeltaLabel,
      weeklyVolumeDeltaPos: metrics.weeklyVolumeDeltaPos,
      weeklySetsCount: metrics.weeklySetsCount,
      weeklySetsLabel: metrics.weeklySetsLabel,
      weeklySetsDeltaLabel: metrics.weeklySetsDeltaLabel,
      weeklySetsDeltaPos: metrics.weeklySetsDeltaPos,
      todayPrCount: 0,
      streakLabel: metrics.streakLabel,
      latestPrTitle: metrics.latestPrTitle,
      latestPrValue: metrics.latestPrValue,
      fourthTileLabel: metrics.fourthTileLabel,
      fourthTileValue: metrics.fourthTileValue,
      fourthTileSub: metrics.fourthTileSub,
      weekSplitLabels: metrics.weekSplitLabels,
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
  const grpStyle = getGroupStyle(group, themeColors);
  const { previews, totalWorkingSets } = buildRoutinePreviews(routine, exerciseNameMap);
  const exCount = (routine.exercises || []).length;

  return {
    dayLabel: pinnedLabel || (nextUp ? `DAY ${nextUp.pointer + 1}` : 'NEXT'),
    title: routine.name.toUpperCase(),
    badge: isDeload ? 'DELOAD' : group.toUpperCase(),
    accentHex: isDeload ? themeColors.telemetry : routine.colorHex || grpStyle.color,
    bgHex: themeColors.background,
    cardHex: themeColors.card,
    elevHex: themeColors.cardElevated,
    borderHex: themeColors.cardBorder,
    buttonTextHex: themeColors.buttonText,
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
    tomorrowShortLabel: '',
    sessionMetaLabel: `${exCount} ex · ${totalWorkingSets} sets`,
    weeklyVolumeLabel: metrics.weeklyVolumeLabel,
    weeklyVolumeDeltaLabel: metrics.weeklyVolumeDeltaLabel,
    weeklyVolumeDeltaPos: metrics.weeklyVolumeDeltaPos,
    weeklySetsCount: metrics.weeklySetsCount,
    weeklySetsLabel: metrics.weeklySetsLabel,
    weeklySetsDeltaLabel: metrics.weeklySetsDeltaLabel,
    weeklySetsDeltaPos: metrics.weeklySetsDeltaPos,
    todayPrCount: 0,
    streakLabel: metrics.streakLabel,
    latestPrTitle: metrics.latestPrTitle,
    latestPrValue: metrics.latestPrValue,
    fourthTileLabel: metrics.fourthTileLabel,
    fourthTileValue: metrics.fourthTileValue,
    fourthTileSub: metrics.fourthTileSub,
    weekSplitLabels: metrics.weekSplitLabels,
    exerciseCount: exCount,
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
  metrics: SharedWidgetMetrics;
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
    metrics,
  } = params;

  const { themeColors } = metrics;
  const primaryLog = todayLogs[0];
  const totalSets = todayLogs.reduce((acc, l) => acc + countLogCompletedSets(l), 0);
  const totalPrs = todayLogs.reduce((acc, l) => acc + (l.prCount || 0), 0);

  const completedSummary =
    totalPrs > 0
      ? `${totalSets} set${totalSets === 1 ? '' : 's'} · ${totalPrs} PR${totalPrs === 1 ? '' : 's'}`
      : `${totalSets} working set${totalSets === 1 ? '' : 's'}`;
  const completedDurationLabel = '';

  const tomorrowLabel = tomorrowRoutine
    ? `Tomorrow: ${tomorrowRoutine.name}`
    : tomorrowIsRest
    ? 'Tomorrow: Rest Day'
    : 'Cycle updated';
  const tomorrowShortLabel = tomorrowRoutine
    ? `Next: ${tomorrowRoutine.name}`
    : tomorrowIsRest
    ? 'Next: Rest'
    : 'Cycle synced';

  const summaryRows: WidgetExercisePreview[] = [
    {
      name: `Session Complete · ${primaryLog.name}`,
      detail: `${totalSets} working sets${totalPrs > 0 ? ` · ${totalPrs} PR${totalPrs === 1 ? '' : 's'}` : ''}`,
      restLabel: totalPrs > 0 ? `${totalPrs} PR` : 'Done',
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
    badge: 'DONE',
    accentHex: themeColors.success,
    bgHex: themeColors.background,
    cardHex: themeColors.card,
    elevHex: themeColors.cardElevated,
    borderHex: themeColors.cardBorder,
    buttonTextHex: '#0A0D13',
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
    tomorrowShortLabel,
    sessionMetaLabel: `${totalSets} set${totalSets === 1 ? '' : 's'} · ${tomorrowShortLabel}`,
    weeklyVolumeLabel: metrics.weeklyVolumeLabel,
    weeklyVolumeDeltaLabel: metrics.weeklyVolumeDeltaLabel,
    weeklyVolumeDeltaPos: metrics.weeklyVolumeDeltaPos,
    weeklySetsCount: metrics.weeklySetsCount,
    weeklySetsLabel: metrics.weeklySetsLabel,
    weeklySetsDeltaLabel: metrics.weeklySetsDeltaLabel,
    weeklySetsDeltaPos: metrics.weeklySetsDeltaPos,
    todayPrCount: totalPrs,
    streakLabel: metrics.streakLabel,
    latestPrTitle: metrics.latestPrTitle,
    latestPrValue: metrics.latestPrValue,
    fourthTileLabel: metrics.fourthTileLabel,
    fourthTileValue: metrics.fourthTileValue,
    fourthTileSub: metrics.fourthTileSub,
    weekSplitLabels: metrics.weekSplitLabels,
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
  const lastWeekDays = getWeekDates(addDays(todayStr, -7));

  const [
    nextUp,
    cycle,
    pointer,
    weeklySchedule,
    dateOverrides,
    activeDeload,
    tomorrowDeload,
    activePlan,
    exerciseNameMap,
    weekLogs,
    lastWeekLogs,
    todayLogs,
    allRoutines,
    volumeStats,
    prs,
    bodyMetricsRolling,
    savedPaletteId,
  ] = await Promise.all([
    CycleRepository.getNextUp(),
    CycleRepository.getCycle(),
    CycleRepository.getPointer(),
    CycleRepository.getWeeklySchedule(),
    CycleRepository.getDateOverrides(),
    CycleRepository.getActiveDeload(todayStr),
    CycleRepository.getActiveDeload(tomorrowStr),
    PlanRepository.getActivePlan(),
    ExerciseRepository.getNameMap(),
    WorkoutLogRepository.getLogsBetween(weekDays[0].dateString, weekDays[6].dateString),
    WorkoutLogRepository.getLogsBetween(lastWeekDays[0].dateString, lastWeekDays[6].dateString),
    WorkoutLogRepository.getLogsForDate(todayStr),
    RoutineRepository.getAll(false),
    WorkoutLogRepository.getVolumeStats(),
    PRRepository.getAll(),
    BodyMetricRepository.getRollingAverages(),
    SettingsRepository.get('theme.paletteId'),
  ]);

  // Always use the dark variant of the user's selected palette so accents pop on dark WidgetKit cards
  const palette = getPaletteById((savedPaletteId as PaletteId) || DEFAULT_PALETTE_ID);
  const themeColors = palette.dark;

  const routineMap = new Map(allRoutines.map((r) => [r.id, r]));
  const weekLogsByDate = new Map<string, WorkoutLog[]>();
  for (const l of weekLogs) {
    const ds = toLocalDateString(new Date(l.startTime));
    const arr = weekLogsByDate.get(ds) || [];
    arr.push(l);
    weekLogsByDate.set(ds, arr);
  }
  const cycleDots = weekDays.map((day) => (weekLogsByDate.get(day.dateString)?.length || 0) > 0);
  const weekSplitLabels = buildWeekSplitLabels({
    weekDays,
    weekLogsByDate,
    todayStr,
    cycle,
    pointer,
    weeklySchedule,
    dateOverrides,
    routineMap,
  });

  const workoutSlotsTotal = Math.max(1, cycle.filter((slot) => slot !== 'rest').length || 6);
  const completedThisWeek = cycleDots.filter(Boolean).length;

  // Weekly sets & delta
  const weeklySetsCount = weekLogs.reduce((acc, l) => acc + countLogCompletedSets(l), 0);
  const lastWeekSetsCount = lastWeekLogs.reduce((acc, l) => acc + countLogCompletedSets(l), 0);
  const setsDelta = weeklySetsCount - lastWeekSetsCount;
  const weeklySetsLabel = `${weeklySetsCount} sets`;
  const weeklySetsDeltaPos = lastWeekSetsCount === 0 ? true : setsDelta >= 0;
  const weeklySetsDeltaLabel =
    lastWeekSetsCount > 0
      ? setsDelta > 0
        ? `+${setsDelta} vs last wk`
        : setsDelta < 0
        ? `${setsDelta} vs last wk`
        : '= last wk'
      : completedThisWeek > 0
      ? `${completedThisWeek} lift${completedThisWeek === 1 ? '' : 's'} this wk`
      : 'This week';

  // Weekly volume & delta (retained for backward compatibility)
  const weeklyVolumeLabel = formatCompactVolume(volumeStats.thisWeekVolume || 0);
  const deltaPct = volumeStats.weekDeltaPercent;
  const weeklyVolumeDeltaPos = deltaPct === null ? true : deltaPct >= 0;
  const weeklyVolumeDeltaLabel =
    deltaPct === null
      ? 'This week'
      : `${deltaPct >= 0 ? '+' : ''}${Math.round(deltaPct)}% vs last wk`;

  // Streak
  const streakWeeks = computeWeeklyStreak(volumeStats.weeklyTrend || []);
  const streakLabel =
    streakWeeks >= 2
      ? `${streakWeeks}-wk streak`
      : completedThisWeek > 0
      ? `${completedThisWeek} lift${completedThisWeek === 1 ? '' : 's'} this wk`
      : 'Start this week';

  // Latest PR (fallback to all-time sessions if no PRs recorded yet)
  const latestPr = prs.find((p) => p.prType === 'best_1rm') || prs[0] || null;
  const latestPrTitle = latestPr
    ? latestPr.exerciseName || 'Personal Record'
    : 'All-time sessions';
  const latestPrValue = latestPr
    ? `${Math.round(latestPr.value)} kg e1RM`
    : `${volumeStats.totalWorkouts || 0} lifts`;

  // Pre-compute tomorrow projection so 4th tile can fall back to UP NEXT when no bodyweight is logged
  const projectedTomorrow = projectScheduleForDate({
    targetDate: tomorrowStr,
    todayStr,
    hasCompletedToday: todayLogs.length > 0,
    cycle,
    pointer,
    routineMap,
    endDate: activePlan?.endDate,
    weeklySchedule,
    dateOverrides,
  });
  const nextScheduledRoutine =
    projectedTomorrow?.kind === 'workout'
      ? projectedTomorrow.routine
      : nextUp?.kind === 'workout'
      ? nextUp.routine
      : nextUp?.kind === 'rest'
      ? nextUp.nextWorkoutAfterRest || null
      : null;

  // Fourth tile: Bodyweight 7d avg if user logs bodyweight, else Up Next workout preview
  const latestBw =
    bodyMetricsRolling.length > 0 ? bodyMetricsRolling[bodyMetricsRolling.length - 1] : null;
  const fourthTileLabel = latestBw ? 'BODYWEIGHT' : 'UP NEXT';
  const fourthTileValue = latestBw
    ? `${latestBw.weight.toFixed(1)} kg`
    : nextScheduledRoutine
    ? nextScheduledRoutine.name
    : 'REST DAY';
  const fourthTileSub = latestBw
    ? `7d avg ${latestBw.rollingAvg.toFixed(1)}`
    : nextScheduledRoutine
    ? `${(nextScheduledRoutine.exercises || []).length} ex · ${countRoutineWorkingSets(nextScheduledRoutine)} sets`
    : 'Recovery day';

  const metrics: SharedWidgetMetrics = {
    weeklyVolumeLabel,
    weeklyVolumeDeltaLabel,
    weeklyVolumeDeltaPos,
    weeklySetsCount,
    weeklySetsLabel,
    weeklySetsDeltaLabel,
    weeklySetsDeltaPos,
    streakLabel,
    latestPrTitle,
    latestPrValue,
    fourthTileLabel,
    fourthTileValue,
    fourthTileSub,
    weekSplitLabels,
    themeColors,
  };

  const weekLabel = computeWeekLabel(
    activePlan?.startDate,
    activePlan?.durationWeeks,
    todayStr
  );
  const isDeload = Boolean(activeDeload);

  // If a workout was already completed today, celebrate today's session & schedule midnight flip to tomorrow!
  if (todayLogs.length > 0) {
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
      completedInCycle: Math.max(1, completedThisWeek),
      cycleDots,
      weekLabel,
      isDeload,
      exerciseNameMap,
      metrics,
    });

    const tomorrowWeekLabel = computeWeekLabel(
      activePlan?.startDate,
      activePlan?.durationWeeks,
      tomorrowStr
    );
    const tomorrowWeekDays = getWeekDates(tomorrowStr);
    const tomorrowDots = tomorrowWeekDays.map(
      (day) => (weekLogsByDate.get(day.dateString)?.length || 0) > 0
    );
    const tomorrowSplitLabels = buildWeekSplitLabels({
      weekDays: tomorrowWeekDays,
      weekLogsByDate,
      todayStr: tomorrowStr,
      cycle,
      pointer,
      weeklySchedule,
      dateOverrides,
      routineMap,
    });

    const tomorrowSnapshot = buildWorkoutOrRestSnapshot({
      targetDateStr: tomorrowStr,
      nextUp,
      projectedRoutine: tomorrowRoutine,
      projectedRest: tomorrowIsRest,
      cycleTotal: workoutSlotsTotal,
      completedInCycle: tomorrowDots.filter(Boolean).length,
      cycleDots: tomorrowDots,
      weeklySchedule,
      weekLabel: tomorrowWeekLabel,
      isDeload: Boolean(tomorrowDeload),
      exerciseNameMap,
      metrics: {
        ...metrics,
        weekSplitLabels: tomorrowSplitLabels,
      },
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
    completedInCycle: completedThisWeek,
    cycleDots,
    weeklySchedule,
    weekLabel,
    isDeload,
    exerciseNameMap,
    metrics,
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

const WIDGET_SYNC_HASH_KEY = 'widgets.lastSyncHash';

let inFlightSync: Promise<void> | null = null;
let queuedSync = false;
let queuedForce = false;
let lastSyncedHash: string | null | undefined = undefined;

function fingerprintPayload(str: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 5381;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 = ((h2 << 5) + h2) ^ c;
  }
  return `${str.length}:${(h1 >>> 0).toString(36)}:${(h2 >>> 0).toString(36)}`;
}

async function runSyncBerzerkWidgets(force: boolean): Promise<void> {
  if (Platform.OS !== 'ios') return;

  try {
    if (isRunningInExpoGo()) return;
    if (!requireOptionalNativeModule('ExpoWidgets')) return;

    const { todaySnapshot, tomorrowSnapshot, tomorrowMidnight } = await buildWidgetTimeline();
    const cleanToday = sanitizeForPlist(todaySnapshot);
    const cleanTomorrow = tomorrowSnapshot ? sanitizeForPlist(tomorrowSnapshot) : null;
    const tomorrowMidnightMs = tomorrowMidnight ? tomorrowMidnight.getTime() : null;

    const hash = fingerprintPayload(
      JSON.stringify({
        today: cleanToday,
        tomorrow: cleanTomorrow,
        tomorrowMidnightMs,
      })
    );

    if (lastSyncedHash === undefined) {
      lastSyncedHash = await SettingsRepository.get(WIDGET_SYNC_HASH_KEY);
    }

    if (!force && lastSyncedHash === hash) {
      return;
    }

    const { BerzerkNextUpWidget } = require('./BerzerkNextUpWidget') as typeof import('./BerzerkNextUpWidget');

    if (cleanTomorrow && tomorrowMidnight && typeof BerzerkNextUpWidget.updateTimeline === 'function') {
      BerzerkNextUpWidget.updateTimeline([
        { date: new Date(), props: cleanToday },
        { date: tomorrowMidnight, props: cleanTomorrow },
      ]);
    } else {
      BerzerkNextUpWidget.updateSnapshot(cleanToday);
    }

    lastSyncedHash = hash;
    await SettingsRepository.setAsync(WIDGET_SYNC_HASH_KEY, hash);
  } catch {
    // WidgetKit sync must never interrupt app flows (e.g., Expo Go or Web).
  }
}

export async function syncBerzerkWidgets(options?: { force?: boolean }): Promise<void> {
  const force = Boolean(options?.force);
  if (inFlightSync) {
    queuedSync = true;
    if (force) queuedForce = true;
    return inFlightSync;
  }

  inFlightSync = (async () => {
    let nextForce = force;
    while (true) {
      await runSyncBerzerkWidgets(nextForce);
      if (!queuedSync) break;
      queuedSync = false;
      nextForce = queuedForce;
      queuedForce = false;
    }
  })().finally(() => {
    inFlightSync = null;
  });

  return inFlightSync;
}
