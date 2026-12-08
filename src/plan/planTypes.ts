import { EquipmentType, MovementPattern, MuscleGroup, RestRules, SetType } from '../types';

export type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type WeeklySchedule = Partial<Record<WeekdayKey, string | null>>;

export interface PlanSetSpec {
  type?: SetType;
  reps: number | [number, number];
  weightKg?: number;
}

export interface PlanExerciseRef {
  exerciseId: string;
  model?: string;
  restSeconds?: number;
  sets: PlanSetSpec[];
  notes?: string;
}

export interface PlanDaySpec {
  id: string;
  name: string;
  description?: string;
  exercises: PlanExerciseRef[];
}

export interface PlanExerciseDefinition {
  id: string;
  name: string;
  muscle: MuscleGroup;
  equipment: EquipmentType;
  secondaryMuscles?: string;
  movementPattern?: MovementPattern;
  instructions?: string;
}

export interface PlanDeloadSpec {
  from: string;
  to: string;
  setsMultiplier?: number;
  weightMultiplier?: number;
  note?: string;
}

export interface PlanFileV1 {
  $schema?: string;
  formatVersion: 1;
  plan: {
    id: string;
    name: string;
    startDate?: string;
    endDate?: string;
    durationWeeks?: number;
    notes?: string;
  };
  cycle: string[];
  weeklySchedule?: WeeklySchedule;
  restRules?: RestRules;
  deloads?: PlanDeloadSpec[];
  exercises: PlanExerciseDefinition[];
  days: PlanDaySpec[];
}

export interface PlanValidationError {
  path: string;
  message: string;
}

export type PlanValidationResult =
  | { ok: true; plan: PlanFileV1 }
  | { ok: false; errors: PlanValidationError[] };
