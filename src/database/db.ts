import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SQLite from 'expo-sqlite';
import { SEED_EXERCISES } from './seedData';
import { Exercise, Routine, CalendarSchedule, WorkoutLog, PersonalRecord, BodyMetric, RoutineExercise } from '../types';

let dbInstance: SQLite.SQLiteDatabase | null = null;

export const getDB = () => {
  if (Platform.OS === 'web') {
    return null;
  }
  if (!dbInstance) {
    dbInstance = SQLite.openDatabaseSync('berzerk_v1.db');
  }
  return dbInstance;
};

export const initializeDatabase = async () => {
  try {
    if (Platform.OS === 'web') {
      await initWebStorage();
      return;
    }

    const db = getDB();
    if (!db) return;

    // Enable WAL mode & Foreign Keys for high performance and integrity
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
        isCustom INTEGER DEFAULT 0,
        createdAt TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS routines (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        colorHex TEXT,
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
        notes TEXT,
        FOREIGN KEY (routineId) REFERENCES routines (id) ON DELETE CASCADE,
        FOREIGN KEY (exerciseId) REFERENCES exercises (id)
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
    `);

    // Check if exercises are already seeded
    const countResult = db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) as count FROM exercises;`);
    const count = (await countResult)?.count ?? 0;

    if (count === 0) {
      const now = new Date().toISOString();
      const insertStmt = db.prepareSync(`
        INSERT INTO exercises (id, name, category, secondaryMuscles, movementPattern, equipment, instructions, isCustom, createdAt)
        VALUES ($id, $name, $category, $secondaryMuscles, $movementPattern, $equipment, $instructions, $isCustom, $createdAt);
      `);

      db.withTransactionSync(() => {
        for (const ex of SEED_EXERCISES) {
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
      });
      insertStmt.finalizeSync();

      // Also seed standard sample routines (Push, Pull, Legs)
      await seedDefaultRoutines(db);
    }
  } catch (error) {
    console.error('Failed to initialize database:', error);
  }
};

const seedDefaultRoutines = async (db: SQLite.SQLiteDatabase) => {
  const now = new Date().toISOString();

  const routines = [
    {
      id: 'routine_push_a',
      name: 'Push A (Chest, Shoulders & Triceps)',
      description: 'Heavy chest focus with overhead pressing and tricep accessories.',
      colorHex: '#FF3B30',
      targetSplit: 'Push',
      exercises: [
        { exerciseId: 'ex_bench_press', targetSets: 4, targetRepsMin: 6, targetRepsMax: 8, targetRpe: 8, restSeconds: 120 },
        { exerciseId: 'ex_overhead_press', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10, targetRpe: 8, restSeconds: 90 },
        { exerciseId: 'ex_incline_db_press', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12, targetRpe: 8.5, restSeconds: 90 },
        { exerciseId: 'ex_cable_lateral_raise', targetSets: 4, targetRepsMin: 12, targetRepsMax: 15, targetRpe: 9, restSeconds: 60 },
        { exerciseId: 'ex_tricep_rope_pushdown', targetSets: 3, targetRepsMin: 12, targetRepsMax: 15, targetRpe: 9, restSeconds: 60 },
      ]
    },
    {
      id: 'routine_pull_a',
      name: 'Pull A (Back, Rear Delts & Biceps)',
      description: 'Deadlift foundation with vertical pulling and bicep hypertrophy.',
      colorHex: '#0A84FF',
      targetSplit: 'Pull',
      exercises: [
        { exerciseId: 'ex_deadlift_conventional', targetSets: 3, targetRepsMin: 5, targetRepsMax: 5, targetRpe: 8.5, restSeconds: 180 },
        { exerciseId: 'ex_lat_pulldown', targetSets: 4, targetRepsMin: 8, targetRepsMax: 10, targetRpe: 8, restSeconds: 90 },
        { exerciseId: 'ex_seated_cable_row', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12, targetRpe: 8, restSeconds: 90 },
        { exerciseId: 'ex_face_pull', targetSets: 3, targetRepsMin: 15, targetRepsMax: 20, targetRpe: 8.5, restSeconds: 60 },
        { exerciseId: 'ex_incline_db_curl', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12, targetRpe: 9, restSeconds: 60 },
      ]
    },
    {
      id: 'routine_legs_a',
      name: 'Legs A (Quads, Hamstrings & Calves)',
      description: 'Squat-driven leg volume for maximal quad and posterior development.',
      colorHex: '#30D158',
      targetSplit: 'Legs',
      exercises: [
        { exerciseId: 'ex_barbell_back_squat', targetSets: 4, targetRepsMin: 6, targetRepsMax: 8, targetRpe: 8.5, restSeconds: 180 },
        { exerciseId: 'ex_romanian_deadlift', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10, targetRpe: 8, restSeconds: 120 },
        { exerciseId: 'ex_leg_press', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12, targetRpe: 8.5, restSeconds: 90 },
        { exerciseId: 'ex_lying_leg_curl', targetSets: 3, targetRepsMin: 12, targetRepsMax: 15, targetRpe: 9, restSeconds: 60 },
        { exerciseId: 'ex_standing_calf_raise', targetSets: 4, targetRepsMin: 15, targetRepsMax: 20, targetRpe: 9, restSeconds: 45 },
      ]
    }
  ];

  for (const r of routines) {
    db.runSync(
      `INSERT INTO routines (id, name, description, colorHex, targetSplit, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [r.id, r.name, r.description, r.colorHex, r.targetSplit, now, now]
    );

    r.exercises.forEach((ex, index) => {
      db.runSync(
        `INSERT INTO routine_exercises (id, routineId, exerciseId, orderIndex, targetSets, targetRepsMin, targetRepsMax, targetRpe, restSeconds, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [`re_${r.id}_${index}`, r.id, ex.exerciseId, index, ex.targetSets, ex.targetRepsMin, ex.targetRepsMax, ex.targetRpe, ex.restSeconds, '']
      );
    });
  }

  // Pre-schedule sample days on current month
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const todayStr = `${year}-${month}-${day}`;

  db.runSync(
    `INSERT INTO calendar_schedules (id, dateString, routineId, isCompleted)
     VALUES (?, ?, ?, ?);`,
    [`sched_today`, todayStr, 'routine_push_a', 0]
  );
};

// Web localStorage abstraction fallback
const WEB_STORAGE_KEYS = {
  EXERCISES: 'berzerk_exercises',
  ROUTINES: 'berzerk_routines',
  ROUTINE_EXERCISES: 'berzerk_routine_exercises',
  SCHEDULES: 'berzerk_schedules',
  WORKOUT_LOGS: 'berzerk_workout_logs',
  SET_LOGS: 'berzerk_set_logs',
  PRS: 'berzerk_prs',
  METRICS: 'berzerk_metrics',
};

const initWebStorage = async () => {
  const existing = await AsyncStorage.getItem(WEB_STORAGE_KEYS.EXERCISES);
  if (!existing) {
    const now = new Date().toISOString();
    const seeded = SEED_EXERCISES.map((e) => ({ ...e, createdAt: now }));
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.EXERCISES, JSON.stringify(seeded));

    // Default routines for web
    const defaultRoutines: Routine[] = [
      {
        id: 'routine_push_a',
        name: 'Push A (Chest, Shoulders & Triceps)',
        description: 'Heavy chest focus with overhead pressing and tricep accessories.',
        colorHex: '#FF3B30',
        targetSplit: 'Push',
        createdAt: now,
        updatedAt: now,
        exercises: [
          { id: 're_1', routineId: 'routine_push_a', exerciseId: 'ex_bench_press', orderIndex: 0, targetSets: 4, targetRepsMin: 6, targetRepsMax: 8, targetRpe: 8, restSeconds: 120 },
          { id: 're_2', routineId: 'routine_push_a', exerciseId: 'ex_overhead_press', orderIndex: 1, targetSets: 3, targetRepsMin: 8, targetRepsMax: 10, targetRpe: 8, restSeconds: 90 },
          { id: 're_3', routineId: 'routine_push_a', exerciseId: 'ex_incline_db_press', orderIndex: 2, targetSets: 3, targetRepsMin: 10, targetRepsMax: 12, targetRpe: 8.5, restSeconds: 90 },
          { id: 're_4', routineId: 'routine_push_a', exerciseId: 'ex_cable_lateral_raise', orderIndex: 3, targetSets: 4, targetRepsMin: 12, targetRepsMax: 15, targetRpe: 9, restSeconds: 60 },
          { id: 're_5', routineId: 'routine_push_a', exerciseId: 'ex_tricep_rope_pushdown', orderIndex: 4, targetSets: 3, targetRepsMin: 12, targetRepsMax: 15, targetRpe: 9, restSeconds: 60 },
        ]
      },
      {
        id: 'routine_pull_a',
        name: 'Pull A (Back, Rear Delts & Biceps)',
        description: 'Deadlift foundation with vertical pulling and bicep hypertrophy.',
        colorHex: '#0A84FF',
        targetSplit: 'Pull',
        createdAt: now,
        updatedAt: now,
        exercises: [
          { id: 're_6', routineId: 'routine_pull_a', exerciseId: 'ex_deadlift_conventional', orderIndex: 0, targetSets: 3, targetRepsMin: 5, targetRepsMax: 5, targetRpe: 8.5, restSeconds: 180 },
          { id: 're_7', routineId: 'routine_pull_a', exerciseId: 'ex_lat_pulldown', orderIndex: 1, targetSets: 4, targetRepsMin: 8, targetRepsMax: 10, targetRpe: 8, restSeconds: 90 },
          { id: 're_8', routineId: 'routine_pull_a', exerciseId: 'ex_seated_cable_row', orderIndex: 2, targetSets: 3, targetRepsMin: 10, targetRepsMax: 12, targetRpe: 8, restSeconds: 90 },
          { id: 're_9', routineId: 'routine_pull_a', exerciseId: 'ex_face_pull', orderIndex: 3, targetSets: 3, targetRepsMin: 15, targetRepsMax: 20, targetRpe: 8.5, restSeconds: 60 },
          { id: 're_10', routineId: 'routine_pull_a', exerciseId: 'ex_incline_db_curl', orderIndex: 4, targetSets: 3, targetRepsMin: 10, targetRepsMax: 12, targetRpe: 9, restSeconds: 60 },
        ]
      },
      {
        id: 'routine_legs_a',
        name: 'Legs A (Quads, Hamstrings & Calves)',
        description: 'Squat-driven leg volume for maximal quad and posterior development.',
        colorHex: '#30D158',
        targetSplit: 'Legs',
        createdAt: now,
        updatedAt: now,
        exercises: [
          { id: 're_11', routineId: 'routine_legs_a', exerciseId: 'ex_barbell_back_squat', orderIndex: 0, targetSets: 4, targetRepsMin: 6, targetRepsMax: 8, targetRpe: 8.5, restSeconds: 180 },
          { id: 're_12', routineId: 'routine_legs_a', exerciseId: 'ex_romanian_deadlift', orderIndex: 1, targetSets: 3, targetRepsMin: 8, targetRepsMax: 10, targetRpe: 8, restSeconds: 120 },
          { id: 're_13', routineId: 'routine_legs_a', exerciseId: 'ex_leg_press', orderIndex: 2, targetSets: 3, targetRepsMin: 10, targetRepsMax: 12, targetRpe: 8.5, restSeconds: 90 },
          { id: 're_14', routineId: 'routine_legs_a', exerciseId: 'ex_lying_leg_curl', orderIndex: 3, targetSets: 3, targetRepsMin: 12, targetRepsMax: 15, targetRpe: 9, restSeconds: 60 },
          { id: 're_15', routineId: 'routine_legs_a', exerciseId: 'ex_standing_calf_raise', orderIndex: 4, targetSets: 4, targetRepsMin: 15, targetRepsMax: 20, targetRpe: 9, restSeconds: 45 },
        ]
      }
    ];

    await AsyncStorage.setItem(WEB_STORAGE_KEYS.ROUTINES, JSON.stringify(defaultRoutines));

    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;

    const defaultSchedules: CalendarSchedule[] = [
      { id: 'sched_today', dateString: todayStr, routineId: 'routine_push_a', isCompleted: false }
    ];
    await AsyncStorage.setItem(WEB_STORAGE_KEYS.SCHEDULES, JSON.stringify(defaultSchedules));
  }
};

export { WEB_STORAGE_KEYS };
