import { EquipmentType, MovementPattern, MuscleGroup, SetType } from '../types';
import {
  PlanFileV1,
  PlanValidationError,
  PlanValidationResult,
  WeekdayKey,
  WeeklySchedule,
} from './planTypes';

const VALID_WEEKDAYS: WeekdayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const VALID_MUSCLES: MuscleGroup[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Forearms',
  'Quadriceps',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Abs',
  'Cardio',
  'Full Body',
];

const VALID_EQUIPMENT: EquipmentType[] = [
  'Barbell',
  'Dumbbell',
  'Cable',
  'Machine',
  'Bodyweight',
  'EZ Bar',
  'Kettlebell',
  'Smith Machine',
  'Bands',
  'Other',
];

const VALID_MOVEMENTS: MovementPattern[] = [
  'Horizontal Push',
  'Vertical Push',
  'Horizontal Pull',
  'Vertical Pull',
  'Squat',
  'Hinge',
  'Lunge',
  'Isolation',
  'Carry',
  'Core',
];

const VALID_SET_TYPES: SetType[] = ['W', 'N', 'D', 'F'];

const isPlainObject = (val: unknown): val is Record<string, unknown> =>
  typeof val === 'object' && val !== null && !Array.isArray(val);

const coerceOptionalText = (val: unknown, sep = ', '): string | undefined => {
  if (val === undefined || val === null) return undefined;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (Array.isArray(val)) {
    const parts = val
      .filter((item) => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean')
      .map((item) => String(item).trim())
      .filter((s) => s.length > 0);
    return parts.length > 0 ? parts.join(sep) : undefined;
  }
  if (typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  return undefined;
};

const isValidDateStr = (val: string): boolean => {
  if (!DATE_RE.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
};

export function validatePlan(raw: unknown): PlanValidationResult {
  const errors: PlanValidationError[] = [];
  const push = (path: string, message: string) => errors.push({ path, message });

  if (!isPlainObject(raw)) {
    return { ok: false, errors: [{ path: '$', message: 'Root value must be a JSON object.' }] };
  }

  if (raw.formatVersion !== 1) {
    push('formatVersion', 'Must be integer 1.');
  }

  // plan metadata
  if (!isPlainObject(raw.plan)) {
    push('plan', 'Missing or invalid plan object.');
  } else {
    if (typeof raw.plan.id !== 'string' || !SLUG_RE.test(raw.plan.id)) {
      push('plan.id', 'Must be a lowercase-with-dashes slug (e.g. "ppl-hypertrophy").');
    }
    if (typeof raw.plan.name !== 'string' || raw.plan.name.trim().length === 0) {
      push('plan.name', 'Must be a non-empty string.');
    }
    if (raw.plan.startDate !== undefined) {
      if (typeof raw.plan.startDate !== 'string' || !isValidDateStr(raw.plan.startDate)) {
        push('plan.startDate', 'Must be a valid YYYY-MM-DD date.');
      }
    }
    if (raw.plan.endDate !== undefined) {
      if (typeof raw.plan.endDate !== 'string' || !isValidDateStr(raw.plan.endDate)) {
        push('plan.endDate', 'Must be a valid YYYY-MM-DD date.');
      } else if (typeof raw.plan.startDate === 'string' && isValidDateStr(raw.plan.startDate) && raw.plan.endDate < raw.plan.startDate) {
        push('plan.endDate', 'Must be on or after plan.startDate.');
      }
    }
    if (raw.plan.durationWeeks !== undefined) {
      if (typeof raw.plan.durationWeeks !== 'number' || !Number.isInteger(raw.plan.durationWeeks) || raw.plan.durationWeeks < 1) {
        push('plan.durationWeeks', 'Must be an integer >= 1.');
      }
    }
    if (raw.plan.notes !== undefined && raw.plan.notes !== null && typeof raw.plan.notes !== 'string' && !Array.isArray(raw.plan.notes)) {
      push('plan.notes', 'Must be a string.');
    }
  }

  // exercises
  const exerciseIds = new Set<string>();
  if (!Array.isArray(raw.exercises) || raw.exercises.length === 0) {
    push('exercises', 'Must be a non-empty array.');
  } else {
    raw.exercises.forEach((ex, i) => {
      const p = `exercises[${i}]`;
      if (!isPlainObject(ex)) {
        push(p, 'Must be an object.');
        return;
      }
      if (typeof ex.id !== 'string' || !SLUG_RE.test(ex.id)) {
        push(`${p}.id`, 'Must be a lowercase-with-dashes slug.');
      } else if (exerciseIds.has(ex.id)) {
        push(`${p}.id`, `Duplicate exercise id "${ex.id}".`);
      } else {
        exerciseIds.add(ex.id);
      }

      if (typeof ex.name !== 'string' || ex.name.trim().length === 0) {
        push(`${p}.name`, 'Must be a non-empty string.');
      }
      if (typeof ex.muscle !== 'string' || !VALID_MUSCLES.includes(ex.muscle as MuscleGroup)) {
        push(`${p}.muscle`, `Must be one of: ${VALID_MUSCLES.join(', ')}.`);
      }
      if (typeof ex.equipment !== 'string' || !VALID_EQUIPMENT.includes(ex.equipment as EquipmentType)) {
        push(`${p}.equipment`, `Must be one of: ${VALID_EQUIPMENT.join(', ')}.`);
      }
      if (ex.movementPattern !== undefined && (typeof ex.movementPattern !== 'string' || !VALID_MOVEMENTS.includes(ex.movementPattern as MovementPattern))) {
        push(`${p}.movementPattern`, `Must be one of: ${VALID_MOVEMENTS.join(', ')}.`);
      }
    });
  }

  // days
  const dayIds = new Set<string>();
  if (!Array.isArray(raw.days) || raw.days.length === 0) {
    push('days', 'Must be a non-empty array.');
  } else {
    raw.days.forEach((day, dIdx) => {
      const dp = `days[${dIdx}]`;
      if (!isPlainObject(day)) {
        push(dp, 'Must be an object.');
        return;
      }
      if (typeof day.id !== 'string' || !SLUG_RE.test(day.id) || day.id === 'rest') {
        push(`${dp}.id`, 'Must be a lowercase-with-dashes slug and cannot be "rest".');
      } else if (dayIds.has(day.id)) {
        push(`${dp}.id`, `Duplicate day id "${day.id}".`);
      } else {
        dayIds.add(day.id);
      }

      if (typeof day.name !== 'string' || day.name.trim().length === 0) {
        push(`${dp}.name`, 'Must be a non-empty string.');
      }

      if (!Array.isArray(day.exercises) || day.exercises.length === 0) {
        push(`${dp}.exercises`, 'Must be a non-empty array.');
      } else {
        day.exercises.forEach((exRef, eIdx) => {
          const ep = `${dp}.exercises[${eIdx}]`;
          if (!isPlainObject(exRef)) {
            push(ep, 'Must be an object.');
            return;
          }
          if (typeof exRef.exerciseId !== 'string' || !exerciseIds.has(exRef.exerciseId)) {
            push(`${ep}.exerciseId`, `Unknown exerciseId "${String(exRef.exerciseId)}" (must exist in exercises[]).`);
          }
          if (exRef.restSeconds !== undefined) {
            if (typeof exRef.restSeconds !== 'number' || !Number.isInteger(exRef.restSeconds) || exRef.restSeconds < 10) {
              push(`${ep}.restSeconds`, 'Must be an integer >= 10.');
            }
          }
          if (!Array.isArray(exRef.sets) || exRef.sets.length === 0) {
            push(`${ep}.sets`, 'Must be a non-empty array.');
          } else {
            let workingCount = 0;
            exRef.sets.forEach((st, sIdx) => {
              const sp = `${ep}.sets[${sIdx}]`;
              if (!isPlainObject(st)) {
                push(sp, 'Must be an object.');
                return;
              }
              if (st.type !== undefined && (typeof st.type !== 'string' || !VALID_SET_TYPES.includes(st.type as SetType))) {
                push(`${sp}.type`, 'Must be one of W, N, D, F.');
              }
              if (st.type !== 'W') {
                workingCount++;
              }
              if (typeof st.reps === 'number') {
                if (!Number.isInteger(st.reps) || st.reps < 1) {
                  push(`${sp}.reps`, 'Must be an integer >= 1 or [min, max].');
                }
              } else if (Array.isArray(st.reps) && st.reps.length === 2) {
                const [minR, maxR] = st.reps;
                if (!Number.isInteger(minR) || !Number.isInteger(maxR) || minR < 1 || minR > maxR) {
                  push(`${sp}.reps`, 'Range [min, max] must have integers with 1 <= min <= max.');
                }
              } else {
                push(`${sp}.reps`, 'Must be a number or [min, max].');
              }
              if (st.weightKg !== undefined && (typeof st.weightKg !== 'number' || st.weightKg < 0)) {
                push(`${sp}.weightKg`, 'Must be a number >= 0.');
              }
            });
            if (workingCount === 0) {
              push(`${ep}.sets`, 'Must include at least one working set (warm-up sets are stripped).');
            }
          }
        });
      }
    });
  }

  // cycle
  if (!Array.isArray(raw.cycle) || raw.cycle.length === 0) {
    push('cycle', 'Must be a non-empty array of day IDs and/or "rest".');
  } else {
    raw.cycle.forEach((entry, i) => {
      if (typeof entry !== 'string' || (entry !== 'rest' && !dayIds.has(entry))) {
        push(`cycle[${i}]`, `Unknown day id "${String(entry)}" (must match a days[].id or be "rest").`);
      }
    });
  }

  // weeklySchedule
  if (raw.weeklySchedule !== undefined) {
    if (!isPlainObject(raw.weeklySchedule)) {
      push('weeklySchedule', 'Must be an object mapping weekdays (mon..sun) to day IDs or null.');
    } else {
      for (const [key, val] of Object.entries(raw.weeklySchedule)) {
        if (!VALID_WEEKDAYS.includes(key as WeekdayKey)) {
          push(`weeklySchedule.${key}`, `Invalid weekday key "${key}". Use one of: ${VALID_WEEKDAYS.join(', ')}.`);
          continue;
        }
        if (val !== null && (typeof val !== 'string' || (val !== 'rest' && !dayIds.has(val)))) {
          push(
            `weeklySchedule.${key}`,
            `Unknown day id "${String(val)}" (must match a days[].id, "rest", or null).`
          );
        }
      }
    }
  }

  // restRules
  if (raw.restRules !== undefined) {
    if (!isPlainObject(raw.restRules)) {
      push('restRules', 'Must be an object.');
    } else {
      if (raw.restRules.warmupSeconds !== undefined && (typeof raw.restRules.warmupSeconds !== 'number' || !Number.isInteger(raw.restRules.warmupSeconds) || raw.restRules.warmupSeconds < 10)) {
        push('restRules.warmupSeconds', 'Must be an integer >= 10.');
      }
      if (!Array.isArray(raw.restRules.byReps) || raw.restRules.byReps.length === 0) {
        push('restRules.byReps', 'Must be a non-empty array.');
      } else {
        raw.restRules.byReps.forEach((rule, i) => {
          const rp = `restRules.byReps[${i}]`;
          if (!isPlainObject(rule)) {
            push(rp, 'Must be an object.');
            return;
          }
          if (typeof rule.upToReps !== 'number' || !Number.isInteger(rule.upToReps) || rule.upToReps < 1) {
            push(`${rp}.upToReps`, 'Must be an integer >= 1.');
          }
          if (typeof rule.seconds !== 'number' || !Number.isInteger(rule.seconds) || rule.seconds < 10) {
            push(`${rp}.seconds`, 'Must be an integer >= 10.');
          }
        });
      }
    }
  }

  // deloads
  if (raw.deloads !== undefined) {
    if (!Array.isArray(raw.deloads)) {
      push('deloads', 'Must be an array.');
    } else {
      raw.deloads.forEach((dl, i) => {
        const dp = `deloads[${i}]`;
        if (!isPlainObject(dl)) {
          push(dp, 'Must be an object.');
          return;
        }
        if (typeof dl.from !== 'string' || !isValidDateStr(dl.from)) {
          push(`${dp}.from`, 'Must be a valid YYYY-MM-DD date.');
        }
        if (typeof dl.to !== 'string' || !isValidDateStr(dl.to)) {
          push(`${dp}.to`, 'Must be a valid YYYY-MM-DD date.');
        } else if (typeof dl.from === 'string' && isValidDateStr(dl.from) && dl.to < dl.from) {
          push(`${dp}.to`, 'Must be on or after "from".');
        }
        if (dl.setsMultiplier !== undefined && (typeof dl.setsMultiplier !== 'number' || dl.setsMultiplier <= 0 || dl.setsMultiplier > 1)) {
          push(`${dp}.setsMultiplier`, 'Must be a number in (0, 1].');
        }
        if (dl.weightMultiplier !== undefined && (typeof dl.weightMultiplier !== 'number' || dl.weightMultiplier <= 0 || dl.weightMultiplier > 1)) {
          push(`${dp}.weightMultiplier`, 'Must be a number in (0, 1].');
        }
      });
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  // Strip warm-up sets and normalize remaining sets as working sets ('N')
  const rawPlan = raw as unknown as PlanFileV1;
  let normalizedWeekly: WeeklySchedule | undefined;
  if (isPlainObject(raw.weeklySchedule)) {
    normalizedWeekly = {};
    for (const [key, val] of Object.entries(raw.weeklySchedule)) {
      normalizedWeekly[key as WeekdayKey] = val === 'rest' ? null : (val as string | null);
    }
  }

  const normalizedPlan: PlanFileV1 = {
    ...rawPlan,
    plan: {
      ...rawPlan.plan,
      name: rawPlan.plan.name.trim(),
      notes: coerceOptionalText(rawPlan.plan.notes, '\n'),
    },
    ...(normalizedWeekly ? { weeklySchedule: normalizedWeekly } : {}),
    ...(rawPlan.deloads
      ? {
          deloads: rawPlan.deloads.map((dl) => ({
            ...dl,
            note: coerceOptionalText(dl.note, ' '),
          })),
        }
      : {}),
    exercises: rawPlan.exercises.map((ex) => ({
      ...ex,
      name: ex.name.trim(),
      secondaryMuscles: coerceOptionalText(ex.secondaryMuscles, ', '),
      instructions: coerceOptionalText(ex.instructions, '\n'),
    })),
    days: rawPlan.days.map((day) => ({
      ...day,
      name: day.name.trim(),
      description: coerceOptionalText(day.description, ' '),
      exercises: day.exercises.map((ex) => ({
        ...ex,
        model: coerceOptionalText(ex.model, ' '),
        notes: coerceOptionalText(ex.notes, '\n'),
        sets: ex.sets
          .filter((s) => s.type !== 'W')
          .map((s) => ({
            reps: s.reps,
            ...(s.weightKg !== undefined ? { weightKg: s.weightKg } : {}),
            type: 'N' as SetType,
          })),
      })),
    })),
  };

  return { ok: true, plan: normalizedPlan };
}
