export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Forearms'
  | 'Quadriceps'
  | 'Hamstrings'
  | 'Glutes'
  | 'Calves'
  | 'Abs'
  | 'Cardio'
  | 'Full Body';

export type MovementPattern =
  | 'Horizontal Push'
  | 'Vertical Push'
  | 'Horizontal Pull'
  | 'Vertical Pull'
  | 'Squat'
  | 'Hinge'
  | 'Lunge'
  | 'Isolation'
  | 'Carry'
  | 'Core';

export type EquipmentType =
  | 'Barbell'
  | 'Dumbbell'
  | 'Cable'
  | 'Machine'
  | 'Bodyweight'
  | 'EZ Bar'
  | 'Kettlebell'
  | 'Smith Machine'
  | 'Bands'
  | 'Other';

export type SetType = 'W' | 'N' | 'D' | 'F'; // Warmup, Normal, Dropset, Failure

export interface Exercise {
  id: string;
  name: string;
  category: MuscleGroup;
  secondaryMuscles?: string;
  movementPattern?: MovementPattern;
  equipment: EquipmentType;
  instructions?: string;
  isCustom: boolean;
  createdAt: string;
}

export interface RoutineExercise {
  id: string;
  routineId: string;
  exerciseId: string;
  orderIndex: number;
  targetSets: number;
  targetRepsMin: number;
  targetRepsMax: number;
  targetRpe?: number;
  restSeconds: number;
  notes?: string;
  exercise?: Exercise;
}

export interface Routine {
  id: string;
  name: string;
  description?: string;
  colorHex?: string;
  targetSplit?: string; // e.g. "Push", "Pull", "Legs", "Upper", "Lower", "Full Body"
  createdAt: string;
  updatedAt: string;
  exercises?: RoutineExercise[];
}

export interface CalendarSchedule {
  id: string;
  dateString: string; // YYYY-MM-DD
  routineId?: string;
  customTitle?: string;
  isCompleted: boolean;
  workoutLogId?: string;
  routine?: Routine;
}

export interface SetLog {
  id: string;
  workoutLogId: string;
  exerciseId: string;
  setNumber: number;
  setType: SetType;
  weight: number;
  reps: number;
  rpe?: number;
  isCompleted: boolean;
  estimatedOneRepMax: number;
  isPr?: boolean;
  prType?: '1RM' | 'Weight' | 'Volume' | 'Reps';
}

export interface WorkoutLog {
  id: string;
  routineId?: string;
  name: string;
  startTime: string;
  endTime?: string;
  durationMinutes: number;
  totalVolume: number;
  totalSets: number;
  prCount: number;
  notes?: string;
  rating?: number; // 1 to 5
  sets?: SetLog[];
}

export interface PersonalRecord {
  id: string;
  exerciseId: string;
  prType: 'heaviest_weight' | 'best_1rm' | 'max_volume_set' | 'max_reps';
  value: number; // weight or volume
  reps: number;
  weight: number;
  achievedAt: string;
  workoutLogId?: string;
  exerciseName?: string;
}

export interface BodyMetric {
  id: string;
  dateString: string; // YYYY-MM-DD
  weightKg: number;
  bodyFatPct?: number;
  chestCm?: number;
  waistCm?: number;
  armsCm?: number;
  thighsCm?: number;
  notes?: string;
  createdAt: string;
}
