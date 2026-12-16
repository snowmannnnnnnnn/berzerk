import { Exercise } from '../types';
import { SettingsRepository } from '../database/repositories/settingsRepository';

export const ACTIVE_WORKOUT_DRAFT_KEY = 'active_workout_draft_v1';
const DRAFT_MAX_AGE_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface DraftSetItem {
  id: string;
  setNumber: number;
  weight: string;
  reps: string;
  targetRepsMin: number;
  targetRepsMax: number;
  targetRepsLabel: string;
  rpe: string;
  previousWeight?: number;
  previousReps?: number;
}

export interface DraftExerciseItem {
  routineExerciseId?: string;
  exercise: Exercise;
  model?: string;
  notes?: string;
  restSeconds: number;
  sets: DraftSetItem[];
}

export interface DraftRestState {
  exIndex: number;
  endsAt: number;
  total: number;
}

export interface ActiveWorkoutDraft {
  version: 1;
  sessionLogId?: string;
  startedAtMs: number;
  startTimeIso: string;
  routineId?: string;
  workoutLogId?: string;
  workoutName: string;
  activeExercises: DraftExerciseItem[];
  activeRest: DraftRestState | null;
  hasSessionEdits: boolean;
  updatedAt: number;
}

let lastPersistedDraftBody: string | null = null;

function serializeDraftBody(draft: ActiveWorkoutDraft): string {
  const { updatedAt: _updatedAt, ...rest } = draft;
  return JSON.stringify(rest);
}

export async function loadActiveWorkoutDraft(): Promise<ActiveWorkoutDraft | null> {
  try {
    const draft = await SettingsRepository.getJSON<ActiveWorkoutDraft | null>(
      ACTIVE_WORKOUT_DRAFT_KEY,
      null
    );
    if (!draft || draft.version !== 1 || typeof draft.startedAtMs !== 'number') {
      return null;
    }
    if (Date.now() - draft.startedAtMs > DRAFT_MAX_AGE_MS) {
      await clearActiveWorkoutDraft();
      return null;
    }
    if (!Array.isArray(draft.activeExercises)) {
      return null;
    }
    lastPersistedDraftBody = serializeDraftBody(draft);
    return draft;
  } catch {
    return null;
  }
}

export async function saveActiveWorkoutDraft(draft: ActiveWorkoutDraft): Promise<void> {
  try {
    const body = serializeDraftBody(draft);
    if (body === lastPersistedDraftBody) return;
    await SettingsRepository.setJSON(ACTIVE_WORKOUT_DRAFT_KEY, draft);
    lastPersistedDraftBody = body;
  } catch {
    // non-fatal
  }
}

export async function saveActiveWorkoutDraftAsync(draft: ActiveWorkoutDraft): Promise<void> {
  try {
    const body = serializeDraftBody(draft);
    if (body === lastPersistedDraftBody) return;
    await SettingsRepository.setJSONAsync(ACTIVE_WORKOUT_DRAFT_KEY, draft);
    lastPersistedDraftBody = body;
  } catch {
    // non-fatal
  }
}

export async function clearActiveWorkoutDraft(): Promise<void> {
  lastPersistedDraftBody = null;
  try {
    await SettingsRepository.remove(ACTIVE_WORKOUT_DRAFT_KEY);
  } catch {
    // non-fatal
  }
}
