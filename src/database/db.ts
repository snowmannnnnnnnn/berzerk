import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { openLocalDatabase, type LocalSQLiteDatabase } from './sqliteClient';
import { FULL_SEED_EXERCISES, SEED_CATALOG_VERSION } from './seedData';
import { matchCatalogExercise } from '../plan/matchCatalogExercise';
import { Exercise } from '../types';

let dbInstance: LocalSQLiteDatabase | null = null;

export const getDB = (): LocalSQLiteDatabase | null => {
  if (Platform.OS === 'web') {
    return null;
  }
  if (!dbInstance) {
    dbInstance = openLocalDatabase();
  }
  return dbInstance;
};

export const WEB_STORAGE_KEYS = {
  EXERCISES: 'berzerk_exercises',
  ROUTINES: 'berzerk_routines',
  ROUTINE_EXERCISES: 'berzerk_routine_exercises',
  SCHEDULES: 'berzerk_schedules',
  WORKOUT_LOGS: 'berzerk_workout_logs',
  SET_LOGS: 'berzerk_set_logs',
  PRS: 'berzerk_prs',
  METRICS: 'berzerk_metrics',
  PLANS: 'berzerk_plans',
  SETTINGS: 'berzerk_settings',
};

export const initializeDatabase = async () => {
  try {
    if (Platform.OS === 'web') {
      await initWebStorage();
      return;
    }

    const db = getDB();
    if (!db) return;

    // Enable WAL mode & Foreign Keys
    db.execSync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS exercises (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        secondaryMuscles TEXT,
        movementPattern TEXT,
        equipment TEXT NOT NULL,
        instructions TEXT,
        personalNote TEXT,
        isCustom INTEGER DEFAULT 0,
        createdAt TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS plans (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        startDate TEXT,
        endDate TEXT,
        durationWeeks INTEGER,
        notes TEXT,
        isActive INTEGER DEFAULT 0,
        importedAt TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS routines (
        id TEXT PRIMARY KEY,
        planId TEXT,
        isArchived INTEGER DEFAULT 0,
        name TEXT NOT NULL,
        description TEXT,
        colorHex TEXT,
        iconKey TEXT,
        targetSplit TEXT,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS routine_exercises (
        id TEXT PRIMARY KEY,
        routineId TEXT NOT NULL,
        exerciseId TEXT NOT NULL,
        orderIndex INTEGER NOT NULL,
        targetSets INTEGER NOT NULL,
        targetRepsMin INTEGER NOT NULL,
        targetRepsMax INTEGER NOT NULL,
        targetRpe REAL,
        restSeconds INTEGER DEFAULT 90,
        model TEXT,
        notes TEXT,
        FOREIGN KEY (routineId) REFERENCES routines (id) ON DELETE CASCADE,
        FOREIGN KEY (exerciseId) REFERENCES exercises (id)
      );

      CREATE TABLE IF NOT EXISTS routine_sets (
        id TEXT PRIMARY KEY,
        routineExerciseId TEXT NOT NULL,
        setNumber INTEGER NOT NULL,
        setType TEXT NOT NULL,
        repsMin INTEGER NOT NULL,
        repsMax INTEGER NOT NULL,
        weightKg REAL,
        FOREIGN KEY (routineExerciseId) REFERENCES routine_exercises (id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS calendar_schedules (
        id TEXT PRIMARY KEY,
        dateString TEXT NOT NULL,
        routineId TEXT,
        customTitle TEXT,
        isCompleted INTEGER DEFAULT 0,
        workoutLogId TEXT,
        FOREIGN KEY (routineId) REFERENCES routines (id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS workout_logs (
        id TEXT PRIMARY KEY,
        routineId TEXT,
        name TEXT NOT NULL,
        startTime TEXT NOT NULL,
        endTime TEXT,
        durationMinutes INTEGER DEFAULT 0,
        totalVolume REAL DEFAULT 0,
        totalSets INTEGER DEFAULT 0,
        prCount INTEGER DEFAULT 0,
        notes TEXT,
        rating INTEGER DEFAULT 5
      );

      CREATE TABLE IF NOT EXISTS set_logs (
        id TEXT PRIMARY KEY,
        workoutLogId TEXT NOT NULL,
        exerciseId TEXT NOT NULL,
        setNumber INTEGER NOT NULL,
        setType TEXT NOT NULL,
        weight REAL NOT NULL,
        reps INTEGER NOT NULL,
        rpe REAL,
        isCompleted INTEGER DEFAULT 1,
        estimatedOneRepMax REAL NOT NULL,
        isPr INTEGER DEFAULT 0,
        prType TEXT,
        FOREIGN KEY (workoutLogId) REFERENCES workout_logs (id) ON DELETE CASCADE,
        FOREIGN KEY (exerciseId) REFERENCES exercises (id)
      );

      CREATE TABLE IF NOT EXISTS personal_records (
        id TEXT PRIMARY KEY,
        exerciseId TEXT NOT NULL,
        prType TEXT NOT NULL,
        value REAL NOT NULL,
        reps INTEGER NOT NULL,
        weight REAL NOT NULL,
        achievedAt TEXT NOT NULL,
        workoutLogId TEXT,
        FOREIGN KEY (exerciseId) REFERENCES exercises (id)
      );

      CREATE TABLE IF NOT EXISTS body_metrics (
        id TEXT PRIMARY KEY,
        dateString TEXT NOT NULL UNIQUE,
        weightKg REAL NOT NULL,
        bodyFatPct REAL,
        chestCm REAL,
        waistCm REAL,
        armsCm REAL,
        thighsCm REAL,
        notes TEXT,
        createdAt TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_set_logs_workoutLogId ON set_logs (workoutLogId);
      CREATE INDEX IF NOT EXISTS idx_set_logs_exerciseId ON set_logs (exerciseId);
      CREATE INDEX IF NOT EXISTS idx_workout_logs_startTime ON workout_logs (startTime);
      CREATE INDEX IF NOT EXISTS idx_workout_logs_routineId ON workout_logs (routineId);
      CREATE INDEX IF NOT EXISTS idx_routine_exercises_routineId ON routine_exercises (routineId);
      CREATE INDEX IF NOT EXISTS idx_routine_sets_routineExerciseId ON routine_sets (routineExerciseId);
    `);

    // Idempotent column migrations for existing databases
    const routineCols = db.getAllSync<{ name: string }>(`PRAGMA table_info(routines);`);
    if (!routineCols.some((c) => c.name === 'planId')) {
      db.execSync(`ALTER TABLE routines ADD COLUMN planId TEXT;`);
    }
    if (!routineCols.some((c) => c.name === 'isArchived')) {
      db.execSync(`ALTER TABLE routines ADD COLUMN isArchived INTEGER DEFAULT 0;`);
    }
    if (!routineCols.some((c) => c.name === 'iconKey')) {
      db.execSync(`ALTER TABLE routines ADD COLUMN iconKey TEXT;`);
    }

    const reCols = db.getAllSync<{ name: string }>(`PRAGMA table_info(routine_exercises);`);
    if (!reCols.some((c) => c.name === 'model')) {
      db.execSync(`ALTER TABLE routine_exercises ADD COLUMN model TEXT;`);
    }

    const exCols = db.getAllSync<{ name: string }>(`PRAGMA table_info(exercises);`);
    if (!exCols.some((c) => c.name === 'personalNote')) {
      db.execSync(`ALTER TABLE exercises ADD COLUMN personalNote TEXT;`);
    }

    // One-time/idempotent cleanup: strip any warm-up ('W') sets from existing plans & renumber 1..N
    const warmupRow = db.getFirstSync<{ count: number }>(
      `SELECT COUNT(*) as count FROM routine_sets WHERE setType = 'W';`
    );
    if ((warmupRow?.count ?? 0) > 0) {
      db.withTransactionSync(() => {
        db.runSync(`DELETE FROM routine_sets WHERE setType = 'W';`);
        db.runSync(`UPDATE routine_sets SET setType = 'N';`);
        const reRows = db.getAllSync<{ id: string }>(`SELECT id FROM routine_exercises;`);
        for (const re of reRows) {
          const remaining = db.getAllSync<{ id: string }>(
            `SELECT id FROM routine_sets WHERE routineExerciseId = ? ORDER BY setNumber ASC;`,
            [re.id]
          );
          remaining.forEach((s, idx) => {
            db.runSync(`UPDATE routine_sets SET setNumber = ? WHERE id = ?;`, [idx + 1, s.id]);
          });
        }
      });
    }

    // Idempotent versioned exercise catalog seeding (existing installs automatically receive new exercises)
    const countResult = db.getFirstSync<{ count: number }>(`SELECT COUNT(*) as count FROM exercises;`);
    const count = countResult?.count ?? 0;
    const versionRow = db.getFirstSync<{ value: string }>(
      `SELECT value FROM app_settings WHERE key = 'seed_catalog_version';`
    );

    if (count === 0 || versionRow?.value !== SEED_CATALOG_VERSION) {
      const now = new Date().toISOString();
      const insertStmt = db.prepareSync(`
        INSERT OR IGNORE INTO exercises (id, name, category, secondaryMuscles, movementPattern, equipment, instructions, isCustom, createdAt)
        VALUES ($id, $name, $category, $secondaryMuscles, $movementPattern, $equipment, $instructions, $isCustom, $createdAt);
      `);

      db.withTransactionSync(() => {
        for (const ex of FULL_SEED_EXERCISES) {
          insertStmt.executeSync({
            $id: ex.id,
            $name: ex.name,
            $category: ex.category,
            $secondaryMuscles: ex.secondaryMuscles || null,
            $movementPattern: ex.movementPattern || null,
            $equipment: ex.equipment,
            $instructions: ex.instructions || null,
            $isCustom: 0,
            $createdAt: now,
          });
        }
        db.runSync(
          `INSERT OR REPLACE INTO app_settings (key, value) VALUES ('seed_catalog_version', ?);`,
          [SEED_CATALOG_VERSION]
        );
      });
      insertStmt.finalizeSync();
    }

    // Auto-migrate previously imported duplicate custom exercises to built-in catalog IDs
    // Preserves 100% of workout logs, PRs, and per-exercise restSeconds without re-importing.
    migrateDuplicateCustomExercisesSQLite(db);
  } catch (error) {
    console.error('Failed to initialize database:', error);
  }
};

// TODO(cleanup): Safe to remove `migrateDuplicateCustomExercisesSQLite` in the next-to-next build
// once existing dev/test installs have run this one-time migration.
const DEDUP_CUSTOM_MIGRATION_KEY = 'migration.dedupCustomCatalog.v1';

function migrateDuplicateCustomExercisesSQLite(db: LocalSQLiteDatabase) {
  try {
    const doneRow = db.getFirstSync<{ value: string }>(
      `SELECT value FROM app_settings WHERE key = ?;`,
      [DEDUP_CUSTOM_MIGRATION_KEY]
    );
    if (doneRow?.value === '1') return;

    const allRaw = db.getAllSync<any>(`SELECT * FROM exercises;`);
    const allExercises: Exercise[] = allRaw.map((r) => ({ ...r, isCustom: Boolean(r.isCustom) }));
    const catalogOnly = allExercises.filter((e) => !e.isCustom);
    const customOnly = allExercises.filter((e) => e.isCustom);

    const remaps: Array<{ fromId: string; toId: string }> = [];
    if (catalogOnly.length > 0 && customOnly.length > 0) {
      for (const custom of customOnly) {
        const match = matchCatalogExercise(
          { id: custom.id, name: custom.name, equipment: custom.equipment, muscle: custom.category },
          catalogOnly
        );
        if (match && match.id !== custom.id) {
          remaps.push({ fromId: custom.id, toId: match.id });
        }
      }
    }

    db.withTransactionSync(() => {
      for (const { fromId, toId } of remaps) {
        db.runSync(`UPDATE routine_exercises SET exerciseId = ? WHERE exerciseId = ?;`, [toId, fromId]);
        db.runSync(`UPDATE set_logs SET exerciseId = ? WHERE exerciseId = ?;`, [toId, fromId]);
        db.runSync(`UPDATE personal_records SET exerciseId = ? WHERE exerciseId = ?;`, [toId, fromId]);
        db.runSync(`DELETE FROM exercises WHERE id = ?;`, [fromId]);
      }
      db.runSync(
        `INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, '1');`,
        [DEDUP_CUSTOM_MIGRATION_KEY]
      );
    });
  } catch (err) {
    console.warn('Duplicate custom exercise migration skipped:', err);
  }
}

const initWebStorage = async () => {
  const existing = await AsyncStorage.getItem(WEB_STORAGE_KEYS.EXERCISES);
  const now = new Date().toISOString();
  if (!existing) {
    const seeded = FULL_SEED_EXERCISES.map((e) => ({ ...e, createdAt: now }));
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.EXERCISES, JSON.stringify(seeded));
  } else {
    try {
      const parsed: any[] = JSON.parse(existing);
      const existingIds = new Set(parsed.map((e) => e.id));
      let added = false;
      for (const seed of FULL_SEED_EXERCISES) {
        if (!existingIds.has(seed.id)) {
          parsed.push({ ...seed, createdAt: now });
          existingIds.add(seed.id);
          added = true;
        }
      }
      if (added) {
        await AsyncStorage.setItem(WEB_STORAGE_KEYS.EXERCISES, JSON.stringify(parsed));
      }
    } catch {
      const seeded = FULL_SEED_EXERCISES.map((e) => ({ ...e, createdAt: now }));
      await AsyncStorage.setItem(WEB_STORAGE_KEYS.EXERCISES, JSON.stringify(seeded));
    }
  }
  const existingRoutines = await AsyncStorage.getItem(WEB_STORAGE_KEYS.ROUTINES);
  if (!existingRoutines) {
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.ROUTINES, JSON.stringify([]));
  } else {
    try {
      const parsed = JSON.parse(existingRoutines);
      let changed = false;
      for (const r of parsed) {
        for (const re of r.exercises || []) {
          if (Array.isArray(re.sets) && re.sets.some((s: any) => s.setType !== 'N')) {
            const working = re.sets.filter((s: any) => s.setType !== 'W');
            re.sets = (working.length > 0 ? working : re.sets).map((s: any, idx: number) => ({
              ...s,
              setNumber: idx + 1,
              setType: 'N',
            }));
            changed = true;
          }
        }
      }
      if (changed) {
        await AsyncStorage.setItem(WEB_STORAGE_KEYS.ROUTINES, JSON.stringify(parsed));
      }
    } catch {
      // ignore malformed storage
    }
  }
  const existingPlans = await AsyncStorage.getItem(WEB_STORAGE_KEYS.PLANS);
  if (!existingPlans) {
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.PLANS, JSON.stringify([]));
  }
  const existingSettings = await AsyncStorage.getItem(WEB_STORAGE_KEYS.SETTINGS);
  if (!existingSettings) {
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.SETTINGS, JSON.stringify({}));
  }
};
