import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDB, WEB_STORAGE_KEYS } from '../database/db';
import { FULL_SEED_EXERCISES, SEED_CATALOG_VERSION } from '../database/seedData';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { PRRepository } from '../database/repositories/prRepository';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import { ACTIVE_WORKOUT_DRAFT_KEY, clearActiveWorkoutDraft } from '../utils/activeWorkoutDraft';
import { cancelRestEndNotification, syncDailyWorkoutNotification } from '../utils/notifications';
import { syncBerzerkWidgets } from '../widgets/syncWidgets';
import { getTodayDateString } from '../utils/dateUtils';
import {
  BackupSummary,
  BackupValidationResult,
  BerzerkBackupTables,
  BerzerkBackupV1,
  LocalSnapshotMeta,
} from './backupTypes';

const MAX_BACKUP_BYTES = 15 * 1024 * 1024; // 15 MB safety limit
const MAX_AUTO_SNAPSHOTS = 7;
const MAX_SAFETY_SNAPSHOTS = 3;
const SNAPSHOTS_DIR_NAME = 'berzerk-snapshots';
const WEB_SNAPSHOTS_KEY = 'berzerk_local_snapshots_v1';
export const LAST_BACKUP_EXPORTED_AT_KEY = 'last_backup_exported_at';

const EXCLUDED_SETTING_KEYS = new Set([
  ACTIVE_WORKOUT_DRAFT_KEY,
  'rest_timer_notif_id',
]);

const REQUIRED_TABLE_KEYS: (keyof BerzerkBackupTables)[] = [
  'exercises',
  'plans',
  'routines',
  'routine_exercises',
  'routine_sets',
  'workout_logs',
  'set_logs',
  'personal_records',
  'body_metrics',
  'calendar_schedules',
  'app_settings',
];

const asString = (v: unknown, fallback = ''): string =>
  typeof v === 'string' ? v : v === null || v === undefined ? fallback : String(v);

const asNullableString = (v: unknown): string | null =>
  v === null || v === undefined || v === '' ? null : String(v);

const asNumber = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const asNullableNumber = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

const asBoolInt = (v: unknown, fallback = 0): number => {
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number') return v ? 1 : 0;
  return fallback;
};

export function summarizeBackup(backup: BerzerkBackupV1): BackupSummary {
  const t = backup.tables;
  const customExercisesCount = t.exercises.filter((e) => Boolean(e.isCustom)).length;
  return {
    exportedAt: backup.exportedAt,
    workoutsCount: t.workout_logs.length,
    setsCount: t.set_logs.length,
    routinesCount: t.routines.filter((r) => !r.isArchived).length,
    bodyMetricsCount: t.body_metrics.length,
    prsCount: t.personal_records.length,
    customExercisesCount,
    plansCount: t.plans.length,
  };
}

export function validateBackupPayload(
  raw: unknown,
  byteLength?: number
): BackupValidationResult {
  if (byteLength !== undefined && byteLength > MAX_BACKUP_BYTES) {
    return { ok: false, error: 'Backup file exceeds the 15 MB safety limit.' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid backup file: expected a JSON object.' };
  }

  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'BERZERK') {
    return { ok: false, error: 'This file is not a BERZERK backup (missing app: "BERZERK").' };
  }
  if (obj.formatVersion !== 1) {
    return {
      ok: false,
      error: `Unsupported backup format version (${String(obj.formatVersion)}).`,
    };
  }
  if (!obj.tables || typeof obj.tables !== 'object' || Array.isArray(obj.tables)) {
    return { ok: false, error: 'Invalid backup file: missing "tables" object.' };
  }

  const tables = obj.tables as Record<string, unknown>;
  for (const key of REQUIRED_TABLE_KEYS) {
    if (!Array.isArray(tables[key])) {
      return { ok: false, error: `Invalid backup file: table "${key}" is missing or malformed.` };
    }
  }

  const backup: BerzerkBackupV1 = {
    app: 'BERZERK',
    formatVersion: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    appVersion: typeof obj.appVersion === 'string' ? obj.appVersion : '1.0.0',
    tables: {
      exercises: tables.exercises as Record<string, unknown>[],
      plans: tables.plans as Record<string, unknown>[],
      routines: tables.routines as Record<string, unknown>[],
      routine_exercises: tables.routine_exercises as Record<string, unknown>[],
      routine_sets: tables.routine_sets as Record<string, unknown>[],
      workout_logs: tables.workout_logs as Record<string, unknown>[],
      set_logs: tables.set_logs as Record<string, unknown>[],
      personal_records: tables.personal_records as Record<string, unknown>[],
      body_metrics: tables.body_metrics as Record<string, unknown>[],
      calendar_schedules: tables.calendar_schedules as Record<string, unknown>[],
      app_settings: (tables.app_settings as Record<string, unknown>[])
        .filter((r) => r && typeof r.key === 'string' && typeof r.value === 'string')
        .map((r) => ({ key: r.key as string, value: r.value as string })),
    },
  };

  return { ok: true, backup, summary: summarizeBackup(backup) };
}

export async function createBackupPayload(): Promise<BerzerkBackupV1> {
  const exportedAt = new Date().toISOString();

  if (Platform.OS === 'web') {
    const readJson = async <T>(key: string, fallback: T): Promise<T> => {
      const s = await AsyncStorage.getItem(key);
      if (!s) return fallback;
      try {
        return JSON.parse(s) as T;
      } catch {
        return fallback;
      }
    };

    const exercises = await readJson<Record<string, unknown>[]>(WEB_STORAGE_KEYS.EXERCISES, []);
    const plans = await readJson<Record<string, unknown>[]>(WEB_STORAGE_KEYS.PLANS, []);
    const routinesRaw = await readJson<any[]>(WEB_STORAGE_KEYS.ROUTINES, []);
    const workoutLogs = await readJson<Record<string, unknown>[]>(WEB_STORAGE_KEYS.WORKOUT_LOGS, []);
    const setLogs = await readJson<Record<string, unknown>[]>(WEB_STORAGE_KEYS.SET_LOGS, []);
    const prs = await readJson<Record<string, unknown>[]>(WEB_STORAGE_KEYS.PRS, []);
    const metrics = await readJson<Record<string, unknown>[]>(WEB_STORAGE_KEYS.METRICS, []);
    const schedules = await readJson<Record<string, unknown>[]>(WEB_STORAGE_KEYS.SCHEDULES, []);
    const settingsObj = await readJson<Record<string, string>>(WEB_STORAGE_KEYS.SETTINGS, {});

    // Flatten embedded routine exercises & sets for consistent schema parity with SQLite
    const routines: Record<string, unknown>[] = [];
    const routineExercises: Record<string, unknown>[] = [];
    const routineSets: Record<string, unknown>[] = [];
    for (const r of routinesRaw) {
      const { exercises: exs, ...rest } = r;
      routines.push(rest);
      for (const re of exs || []) {
        const { sets, exercise: _ignored, ...reRest } = re;
        routineExercises.push(reRest);
        for (const s of sets || []) {
          routineSets.push(s);
        }
      }
    }

    const appSettings = Object.entries(settingsObj)
      .filter(([k]) => !EXCLUDED_SETTING_KEYS.has(k))
      .map(([key, value]) => ({ key, value: String(value) }));

    return {
      app: 'BERZERK',
      formatVersion: 1,
      exportedAt,
      appVersion: '1.0.0',
      tables: {
        // Export custom/non-catalog exercises or built-ins with sticky setup notes to keep files lean
        exercises: exercises.filter(
          (e) =>
            Boolean(e.isCustom) ||
            !asString(e.id).startsWith('ex_fdb_') ||
            Boolean(asNullableString(e.personalNote))
        ),
        plans,
        routines,
        routine_exercises: routineExercises,
        routine_sets: routineSets,
        workout_logs: workoutLogs,
        set_logs: setLogs,
        personal_records: prs,
        body_metrics: metrics,
        calendar_schedules: schedules,
        app_settings: appSettings,
      },
    };
  }

  const db = getDB();
  if (!db) {
    throw new Error('Local SQLite database unavailable.');
  }

  // Export custom exercises, exercises with sticky setup notes, or any referenced by routines/logs/PRs
  const exercises = db.getAllSync<Record<string, unknown>>(`
    SELECT * FROM exercises
    WHERE isCustom = 1
       OR id NOT LIKE 'ex_fdb_%'
       OR (personalNote IS NOT NULL AND personalNote != '')
       OR id IN (SELECT DISTINCT exerciseId FROM routine_exercises)
       OR id IN (SELECT DISTINCT exerciseId FROM set_logs)
       OR id IN (SELECT DISTINCT exerciseId FROM personal_records);
  `);
  const plans = db.getAllSync<Record<string, unknown>>(`SELECT * FROM plans;`);
  const routines = db.getAllSync<Record<string, unknown>>(`SELECT * FROM routines;`);
  const routine_exercises = db.getAllSync<Record<string, unknown>>(`SELECT * FROM routine_exercises;`);
  const routine_sets = db.getAllSync<Record<string, unknown>>(`SELECT * FROM routine_sets;`);
  const workout_logs = db.getAllSync<Record<string, unknown>>(`SELECT * FROM workout_logs;`);
  const set_logs = db.getAllSync<Record<string, unknown>>(`SELECT * FROM set_logs;`);
  const personal_records = db.getAllSync<Record<string, unknown>>(`SELECT * FROM personal_records;`);
  const body_metrics = db.getAllSync<Record<string, unknown>>(`SELECT * FROM body_metrics;`);
  const calendar_schedules = db.getAllSync<Record<string, unknown>>(`SELECT * FROM calendar_schedules;`);
  const rawSettings = db.getAllSync<{ key: string; value: string }>(`SELECT key, value FROM app_settings;`);
  const app_settings = rawSettings.filter((row) => !EXCLUDED_SETTING_KEYS.has(row.key));

  return {
    app: 'BERZERK',
    formatVersion: 1,
    exportedAt,
    appVersion: '1.0.0',
    tables: {
      exercises,
      plans,
      routines,
      routine_exercises,
      routine_sets,
      workout_logs,
      set_logs,
      personal_records,
      body_metrics,
      calendar_schedules,
      app_settings,
    },
  };
}

export async function exportBackupToShareSheet(
  existingBackup?: BerzerkBackupV1,
  customFilename?: string
): Promise<{ ok: boolean; message: string }> {
  const backup = existingBackup || (await createBackupPayload());
  const jsonText = JSON.stringify(backup, null, 2);
  const filename = customFilename || `berzerk-backup-${getTodayDateString()}.berzerk-backup.json`;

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
    await SettingsRepository.set(LAST_BACKUP_EXPORTED_AT_KEY, new Date().toISOString());
    return { ok: true, message: `Downloaded ${filename}` };
  }

  const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');

  const file = new File(Paths.cache, filename);
  await file.write(jsonText);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    return { ok: false, message: `Saved to cache (${filename}), but sharing is unavailable.` };
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Save BERZERK Backup',
    UTI: 'public.json',
  });

  await SettingsRepository.set(LAST_BACKUP_EXPORTED_AT_KEY, new Date().toISOString());
  return { ok: true, message: `Exported ${filename}` };
}

interface WebStoredSnapshot {
  meta: LocalSnapshotMeta;
  payload: BerzerkBackupV1;
}

export async function saveLocalAutoSnapshot(
  kind: 'auto' | 'pre-restore' | 'pre-history' = 'auto'
): Promise<void> {
  try {
    const backup = await createBackupPayload();
    const summary = summarizeBackup(backup);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `${kind}-${stamp}.berzerk-backup.json`;

    if (Platform.OS === 'web') {
      const raw = await AsyncStorage.getItem(WEB_SNAPSHOTS_KEY);
      const list: WebStoredSnapshot[] = raw ? JSON.parse(raw) : [];
      list.unshift({
        meta: {
          filename,
          kind,
          createdAt: backup.exportedAt,
          workoutsCount: summary.workoutsCount,
          setsCount: summary.setsCount,
          bodyMetricsCount: summary.bodyMetricsCount,
        },
        payload: backup,
      });
      await AsyncStorage.setItem(WEB_SNAPSHOTS_KEY, JSON.stringify(list.slice(0, 5)));
      return;
    }

    const { Directory, File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    const dir = new Directory(Paths.document, SNAPSHOTS_DIR_NAME);
    if (!dir.exists) {
      dir.create({ idempotent: true, intermediates: true });
    }

    const file = new File(dir, filename);
    await file.write(JSON.stringify(backup));

    // Prune older snapshots per kind
    const items = dir.list().filter((item): item is InstanceType<typeof File> => item instanceof File);
    const matching = items
      .filter((f) => f.name.startsWith(`${kind}-`) && f.name.endsWith('.berzerk-backup.json'))
      .sort((a, b) => b.name.localeCompare(a.name));

    const keepLimit = kind === 'auto' ? MAX_AUTO_SNAPSHOTS : MAX_SAFETY_SNAPSHOTS;
    for (const stale of matching.slice(keepLimit)) {
      try {
        stale.delete();
      } catch {
        // ignore prune failure
      }
    }
  } catch {
    // Auto-snapshots are a silent failsafe and must never interrupt user actions
  }
}

export async function listLocalAutoSnapshots(): Promise<LocalSnapshotMeta[]> {
  try {
    if (Platform.OS === 'web') {
      const raw = await AsyncStorage.getItem(WEB_SNAPSHOTS_KEY);
      const list: WebStoredSnapshot[] = raw ? JSON.parse(raw) : [];
      return list.map((item) => item.meta);
    }

    const { Directory, File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    const dir = new Directory(Paths.document, SNAPSHOTS_DIR_NAME);
    if (!dir.exists) return [];

    const files = dir
      .list()
      .filter(
        (item): item is InstanceType<typeof File> =>
          item instanceof File && item.name.endsWith('.berzerk-backup.json')
      )
      .sort((a, b) => b.name.localeCompare(a.name));

    const metas: LocalSnapshotMeta[] = [];
    for (const f of files.slice(0, 12)) {
      try {
        const text = await f.text();
        const parsed = JSON.parse(text);
        const res = validateBackupPayload(parsed, text.length);
        if (!res.ok) continue;
        const kind: LocalSnapshotMeta['kind'] = f.name.startsWith('pre-restore-')
          ? 'pre-restore'
          : f.name.startsWith('pre-history-')
          ? 'pre-history'
          : 'auto';
        metas.push({
          filename: f.name,
          kind,
          createdAt: res.summary.exportedAt,
          workoutsCount: res.summary.workoutsCount,
          setsCount: res.summary.setsCount,
          bodyMetricsCount: res.summary.bodyMetricsCount,
        });
      } catch {
        // skip corrupted snapshot file
      }
    }

    return metas;
  } catch {
    return [];
  }
}

export async function readLocalAutoSnapshot(filename: string): Promise<BackupValidationResult> {
  // Prevent path traversal: allow only bare filenames ending in .berzerk-backup.json
  if (!filename || filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
    return { ok: false, error: 'Invalid snapshot filename.' };
  }

  try {
    if (Platform.OS === 'web') {
      const raw = await AsyncStorage.getItem(WEB_SNAPSHOTS_KEY);
      const list: WebStoredSnapshot[] = raw ? JSON.parse(raw) : [];
      const hit = list.find((s) => s.meta.filename === filename);
      if (!hit) return { ok: false, error: 'Snapshot not found.' };
      return validateBackupPayload(hit.payload);
    }

    const { Directory, File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    const dir = new Directory(Paths.document, SNAPSHOTS_DIR_NAME);
    const file = new File(dir, filename);
    if (!file.exists) {
      return { ok: false, error: 'Snapshot file no longer exists on device.' };
    }
    const text = await file.text();
    const parsed = JSON.parse(text);
    return validateBackupPayload(parsed, text.length);
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Failed to read snapshot.' };
  }
}

export async function restoreBackupPayload(backup: BerzerkBackupV1): Promise<void> {
  // 1. Always preserve current state before overwriting
  await saveLocalAutoSnapshot('pre-restore');

  // 2. Clear any live draft or rest notification that could reference deleted IDs
  await clearActiveWorkoutDraft();
  await cancelRestEndNotification();

  const t = backup.tables;
  const now = new Date().toISOString();

  if (Platform.OS === 'web') {
    const seedMerged = [...FULL_SEED_EXERCISES.map((e) => ({ ...e, createdAt: now }))];
    const byId = new Map<string, any>(seedMerged.map((e) => [e.id, e]));
    for (const ex of t.exercises) {
      const id = asString(ex.id);
      if (id) byId.set(id, { ...ex, id });
    }
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.EXERCISES, JSON.stringify(Array.from(byId.values())));
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.PLANS, JSON.stringify(t.plans));

    // Re-nest routine_exercises and routine_sets for web storage shape
    const setsByRe = new Map<string, any[]>();
    for (const s of t.routine_sets) {
      const reId = asString(s.routineExerciseId);
      const arr = setsByRe.get(reId) || [];
      arr.push(s);
      setsByRe.set(reId, arr);
    }
    const reByRoutine = new Map<string, any[]>();
    for (const re of t.routine_exercises) {
      const rId = asString(re.routineId);
      const reId = asString(re.id);
      const arr = reByRoutine.get(rId) || [];
      arr.push({ ...re, sets: setsByRe.get(reId) || [] });
      reByRoutine.set(rId, arr);
    }
    const webRoutines = t.routines.map((r) => ({
      ...r,
      exercises: reByRoutine.get(asString(r.id)) || [],
    }));

    await AsyncStorage.setItem(WEB_STORAGE_KEYS.ROUTINES, JSON.stringify(webRoutines));
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.WORKOUT_LOGS, JSON.stringify(t.workout_logs));
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.SET_LOGS, JSON.stringify(t.set_logs));
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.PRS, JSON.stringify(t.personal_records));
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.METRICS, JSON.stringify(t.body_metrics));
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.SCHEDULES, JSON.stringify(t.calendar_schedules));

    const settingsMap: Record<string, string> = {};
    for (const row of t.app_settings) {
      if (!EXCLUDED_SETTING_KEYS.has(row.key)) {
        settingsMap[row.key] = row.value;
      }
    }
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.SETTINGS, JSON.stringify(settingsMap));

    ExerciseRepository.invalidateCache();
    await PRRepository.rebuildAllFromLogs();
    return;
  }

  const db = getDB();
  if (!db) {
    throw new Error('Local SQLite database unavailable.');
  }

  db.execSync(`PRAGMA foreign_keys = OFF;`);
  try {
    db.withTransactionSync(() => {
      // Clear tables cleanly
      db.runSync(`DELETE FROM set_logs;`);
      db.runSync(`DELETE FROM workout_logs;`);
      db.runSync(`DELETE FROM personal_records;`);
      db.runSync(`DELETE FROM body_metrics;`);
      db.runSync(`DELETE FROM calendar_schedules;`);
      db.runSync(`DELETE FROM routine_sets;`);
      db.runSync(`DELETE FROM routine_exercises;`);
      db.runSync(`DELETE FROM routines;`);
      db.runSync(`DELETE FROM plans;`);
      db.runSync(`DELETE FROM exercises;`);
      db.runSync(`DELETE FROM app_settings;`);

      // 1. Re-seed full built-in catalog first
      const seedStmt = db.prepareSync(`
        INSERT OR IGNORE INTO exercises (id, name, category, secondaryMuscles, movementPattern, equipment, instructions, isCustom, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
      `);
      try {
        for (const ex of FULL_SEED_EXERCISES) {
          seedStmt.executeSync([
            ex.id,
            ex.name,
            ex.category,
            ex.secondaryMuscles || null,
            ex.movementPattern || null,
            ex.equipment,
            ex.instructions || null,
            0,
            now,
          ]);
        }
      } finally {
        seedStmt.finalizeSync();
      }

      // 2. Restore backup exercises (custom + overrides + sticky personal setup notes)
      const exStmt = db.prepareSync(`
        INSERT OR REPLACE INTO exercises (id, name, category, secondaryMuscles, movementPattern, equipment, instructions, personalNote, isCustom, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
      `);
      try {
        for (const ex of t.exercises) {
          const id = asString(ex.id);
          const name = asString(ex.name);
          if (!id || !name) continue;
          exStmt.executeSync([
            id,
            name,
            asString(ex.category, 'Full Body'),
            asNullableString(ex.secondaryMuscles),
            asNullableString(ex.movementPattern),
            asString(ex.equipment, 'Other'),
            asNullableString(ex.instructions),
            asNullableString(ex.personalNote),
            asBoolInt(ex.isCustom, 0),
            asString(ex.createdAt, now),
          ]);
        }
      } finally {
        exStmt.finalizeSync();
      }

      // 3. Plans
      const planStmt = db.prepareSync(`
        INSERT OR REPLACE INTO plans (id, name, startDate, endDate, durationWeeks, notes, isActive, importedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?);
      `);
      try {
        for (const p of t.plans) {
          const id = asString(p.id);
          if (!id) continue;
          planStmt.executeSync([
            id,
            asString(p.name, 'Imported Plan'),
            asNullableString(p.startDate),
            asNullableString(p.endDate),
            asNullableNumber(p.durationWeeks),
            asNullableString(p.notes),
            asBoolInt(p.isActive, 0),
            asString(p.importedAt, now),
          ]);
        }
      } finally {
        planStmt.finalizeSync();
      }

      // 4. Routines
      const rStmt = db.prepareSync(`
        INSERT OR REPLACE INTO routines (id, planId, isArchived, name, description, colorHex, iconKey, targetSplit, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
      `);
      try {
        for (const r of t.routines) {
          const id = asString(r.id);
          if (!id) continue;
          rStmt.executeSync([
            id,
            asNullableString(r.planId),
            asBoolInt(r.isArchived, 0),
            asString(r.name, 'Routine'),
            asNullableString(r.description),
            asNullableString(r.colorHex),
            asNullableString(r.iconKey),
            asNullableString(r.targetSplit),
            asString(r.createdAt, now),
            asString(r.updatedAt, now),
          ]);
        }
      } finally {
        rStmt.finalizeSync();
      }

      // 5. Routine Exercises
      const reStmt = db.prepareSync(`
        INSERT OR REPLACE INTO routine_exercises (id, routineId, exerciseId, orderIndex, targetSets, targetRepsMin, targetRepsMax, targetRpe, restSeconds, model, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
      `);
      try {
        for (const re of t.routine_exercises) {
          const id = asString(re.id);
          const routineId = asString(re.routineId);
          const exerciseId = asString(re.exerciseId);
          if (!id || !routineId || !exerciseId) continue;
          reStmt.executeSync([
            id,
            routineId,
            exerciseId,
            asNumber(re.orderIndex, 0),
            asNumber(re.targetSets, 3),
            asNumber(re.targetRepsMin, 8),
            asNumber(re.targetRepsMax, 12),
            asNullableNumber(re.targetRpe),
            asNumber(re.restSeconds, 90),
            asNullableString(re.model),
            asNullableString(re.notes),
          ]);
        }
      } finally {
        reStmt.finalizeSync();
      }

      // 6. Routine Sets
      const rsStmt = db.prepareSync(`
        INSERT OR REPLACE INTO routine_sets (id, routineExerciseId, setNumber, setType, repsMin, repsMax, weightKg)
        VALUES (?, ?, ?, ?, ?, ?, ?);
      `);
      try {
        for (const rs of t.routine_sets) {
          const id = asString(rs.id);
          const reId = asString(rs.routineExerciseId);
          if (!id || !reId) continue;
          rsStmt.executeSync([
            id,
            reId,
            asNumber(rs.setNumber, 1),
            asString(rs.setType, 'N'),
            asNumber(rs.repsMin, 8),
            asNumber(rs.repsMax, 12),
            asNullableNumber(rs.weightKg),
          ]);
        }
      } finally {
        rsStmt.finalizeSync();
      }

      // 7. Workout Logs
      const wlStmt = db.prepareSync(`
        INSERT OR REPLACE INTO workout_logs (id, routineId, name, startTime, endTime, durationMinutes, totalVolume, totalSets, prCount, notes, rating)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
      `);
      try {
        for (const wl of t.workout_logs) {
          const id = asString(wl.id);
          if (!id) continue;
          wlStmt.executeSync([
            id,
            asNullableString(wl.routineId),
            asString(wl.name, 'Workout'),
            asString(wl.startTime, now),
            asNullableString(wl.endTime),
            asNumber(wl.durationMinutes, 0),
            asNumber(wl.totalVolume, 0),
            asNumber(wl.totalSets, 0),
            asNumber(wl.prCount, 0),
            asNullableString(wl.notes),
            asNumber(wl.rating, 5),
          ]);
        }
      } finally {
        wlStmt.finalizeSync();
      }

      // 8. Set Logs
      const slStmt = db.prepareSync(`
        INSERT OR REPLACE INTO set_logs (id, workoutLogId, exerciseId, setNumber, setType, weight, reps, rpe, isCompleted, estimatedOneRepMax, isPr, prType)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
      `);
      try {
        for (const sl of t.set_logs) {
          const id = asString(sl.id);
          const wlId = asString(sl.workoutLogId);
          const exId = asString(sl.exerciseId);
          if (!id || !wlId || !exId) continue;
          slStmt.executeSync([
            id,
            wlId,
            exId,
            asNumber(sl.setNumber, 1),
            asString(sl.setType, 'N'),
            asNumber(sl.weight, 0),
            asNumber(sl.reps, 0),
            asNullableNumber(sl.rpe),
            asBoolInt(sl.isCompleted, 1),
            asNumber(sl.estimatedOneRepMax, 0),
            asBoolInt(sl.isPr, 0),
            asNullableString(sl.prType),
          ]);
        }
      } finally {
        slStmt.finalizeSync();
      }

      // 9. Personal Records
      const prStmt = db.prepareSync(`
        INSERT OR REPLACE INTO personal_records (id, exerciseId, prType, value, reps, weight, achievedAt, workoutLogId)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?);
      `);
      try {
        for (const pr of t.personal_records) {
          const id = asString(pr.id);
          const exId = asString(pr.exerciseId);
          if (!id || !exId) continue;
          prStmt.executeSync([
            id,
            exId,
            asString(pr.prType, 'best_1rm'),
            asNumber(pr.value, 0),
            asNumber(pr.reps, 0),
            asNumber(pr.weight, 0),
            asString(pr.achievedAt, now),
            asNullableString(pr.workoutLogId),
          ]);
        }
      } finally {
        prStmt.finalizeSync();
      }

      // 10. Body Metrics
      const bmStmt = db.prepareSync(`
        INSERT OR REPLACE INTO body_metrics (id, dateString, weightKg, bodyFatPct, chestCm, waistCm, armsCm, thighsCm, notes, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
      `);
      try {
        for (const bm of t.body_metrics) {
          const id = asString(bm.id);
          const ds = asString(bm.dateString);
          if (!id || !ds) continue;
          bmStmt.executeSync([
            id,
            ds,
            asNumber(bm.weightKg, 0),
            asNullableNumber(bm.bodyFatPct),
            asNullableNumber(bm.chestCm),
            asNullableNumber(bm.waistCm),
            asNullableNumber(bm.armsCm),
            asNullableNumber(bm.thighsCm),
            asNullableString(bm.notes),
            asString(bm.createdAt, now),
          ]);
        }
      } finally {
        bmStmt.finalizeSync();
      }

      // 11. Calendar Schedules
      const csStmt = db.prepareSync(`
        INSERT OR REPLACE INTO calendar_schedules (id, dateString, routineId, customTitle, isCompleted, workoutLogId)
        VALUES (?, ?, ?, ?, ?, ?);
      `);
      try {
        for (const cs of t.calendar_schedules) {
          const id = asString(cs.id);
          const ds = asString(cs.dateString);
          if (!id || !ds) continue;
          csStmt.executeSync([
            id,
            ds,
            asNullableString(cs.routineId),
            asNullableString(cs.customTitle),
            asBoolInt(cs.isCompleted, 0),
            asNullableString(cs.workoutLogId),
          ]);
        }
      } finally {
        csStmt.finalizeSync();
      }

      // 12. App Settings (preserve seed_catalog_version)
      const stStmt = db.prepareSync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?);`);
      try {
        for (const row of t.app_settings) {
          if (!row.key || EXCLUDED_SETTING_KEYS.has(row.key)) continue;
          stStmt.executeSync([row.key, row.value]);
        }
        stStmt.executeSync(['seed_catalog_version', SEED_CATALOG_VERSION]);
      } finally {
        stStmt.finalizeSync();
      }
    });
  } finally {
    db.execSync(`PRAGMA foreign_keys = ON;`);
  }

  ExerciseRepository.invalidateCache();
  await PRRepository.rebuildAllFromLogs();
  syncDailyWorkoutNotification().catch(() => {});
  syncBerzerkWidgets().catch(() => {});
  try {
    const laMod = require('../widgets/liveActivityManager') as typeof import('../widgets/liveActivityManager');
    laMod.endRestLiveActivity().catch(() => {});
  } catch {
    // ignore
  }
}
