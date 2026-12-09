export interface BerzerkBackupTables {
  exercises: Record<string, unknown>[];
  plans: Record<string, unknown>[];
  routines: Record<string, unknown>[];
  routine_exercises: Record<string, unknown>[];
  routine_sets: Record<string, unknown>[];
  workout_logs: Record<string, unknown>[];
  set_logs: Record<string, unknown>[];
  personal_records: Record<string, unknown>[];
  body_metrics: Record<string, unknown>[];
  calendar_schedules: Record<string, unknown>[];
  app_settings: { key: string; value: string }[];
}

export interface BerzerkBackupV1 {
  app: 'BERZERK';
  formatVersion: 1;
  exportedAt: string;
  appVersion: string;
  tables: BerzerkBackupTables;
}

export interface BackupSummary {
  exportedAt: string;
  workoutsCount: number;
  setsCount: number;
  routinesCount: number;
  bodyMetricsCount: number;
  prsCount: number;
  customExercisesCount: number;
  plansCount: number;
}

export interface LocalSnapshotMeta {
  filename: string;
  kind: 'auto' | 'pre-restore' | 'pre-history';
  createdAt: string;
  workoutsCount: number;
  setsCount: number;
  bodyMetricsCount: number;
}

export type BackupValidationResult =
  | { ok: true; backup: BerzerkBackupV1; summary: BackupSummary }
  | { ok: false; error: string };
