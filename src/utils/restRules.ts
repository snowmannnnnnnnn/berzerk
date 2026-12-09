import { RestRules, Routine, SetType } from '../types';

export const DEFAULT_REST_RULES: RestRules = {
  byReps: [
    { upToReps: 8, seconds: 180 },
    { upToReps: 12, seconds: 120 },
    { upToReps: 15, seconds: 90 },
    { upToReps: 999, seconds: 60 },
  ],
};

export const getMinWorkingReps = (
  sets?: { setType: SetType; repsMin: number }[],
  fallbackMin?: number
): number | undefined => {
  if (sets && sets.length > 0) {
    const working = sets.filter((s) => s.setType !== 'W' && s.repsMin > 0);
    if (working.length > 0) {
      return Math.min(...working.map((s) => s.repsMin));
    }
    const allPos = sets.filter((s) => s.repsMin > 0);
    if (allPos.length > 0) {
      return Math.min(...allPos.map((s) => s.repsMin));
    }
  }
  return fallbackMin && fallbackMin > 0 ? fallbackMin : undefined;
};

export const resolveRestSeconds = (params: {
  explicitRestSeconds?: number;
  workingSetsMinReps?: number;
  restRules?: RestRules;
}): number => {
  const { explicitRestSeconds, workingSetsMinReps, restRules } = params;
  if (explicitRestSeconds && explicitRestSeconds > 0) {
    return Math.round(explicitRestSeconds);
  }
  const rules = restRules || DEFAULT_REST_RULES;
  if (workingSetsMinReps && workingSetsMinReps > 0) {
    const sorted = [...rules.byReps].sort((a, b) => a.upToReps - b.upToReps);
    for (const rule of sorted) {
      if (workingSetsMinReps <= rule.upToReps) {
        return rule.seconds;
      }
    }
    if (sorted.length > 0) {
      return sorted[sorted.length - 1].seconds;
    }
  }
  return 120;
};

export const formatRestShort = (seconds: number): string => {
  const s = Math.max(0, Math.round(seconds));
  if (s === 90) return '90s';
  if (s < 60) return `${s}s`;
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (rem === 0) return `${mins}m`;
  return `${mins}m ${rem}s`;
};

export const formatCountdown = (seconds: number): string => {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

export const formatElapsedTime = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
};

export const estimateRoutineMinutes = (routine: Routine): number => {
  const exercises = routine.exercises || [];
  if (exercises.length === 0) return 30;

  let totalSeconds = 120; // brief transition buffer
  for (const ex of exercises) {
    const working = ex.sets ? ex.sets.filter((s) => s.setType !== 'W') : [];
    const setCount = working.length > 0 ? working.length : ex.targetSets || 3;
    const restPerSet = ex.restSeconds || 90;

    totalSeconds += setCount * 40; // avg active time per working set
    totalSeconds += Math.max(0, setCount - 1) * restPerSet + 90;
  }

  const mins = Math.round(totalSeconds / 60 / 5) * 5;
  return Math.max(15, mins);
};
