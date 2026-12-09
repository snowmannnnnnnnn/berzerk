import { EquipmentType, Exercise, MovementPattern, MuscleGroup } from '../types';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { filterAndRankExercises, inferExerciseMetadata } from './exerciseSearch';

const WGER_ENGLISH_URL = 'https://wger.de/api/v2/exercise-translation/?language=2&limit=1000';
const FETCH_TIMEOUT_MS = 6000;
const MAX_NAME_LEN = 120;
const MAX_INSTRUCTIONS_LEN = 360;

export interface OnlineExerciseCandidate {
  remoteId: number;
  name: string;
  category: MuscleGroup;
  equipment: EquipmentType;
  movementPattern: MovementPattern;
  instructions?: string;
}

interface WgerTranslationItem {
  id?: unknown;
  name?: unknown;
  description?: unknown;
}

// Session-scoped cache so "Search Online" only hits the network once per app session
let cachedWgerExercises: Exercise[] | null = null;

export function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseWgerResponse(payload: unknown): Exercise[] {
  if (!payload || typeof payload !== 'object') return [];
  const results = (payload as { results?: unknown }).results;
  if (!Array.isArray(results)) return [];

  const seenNames = new Set<string>();
  const out: Exercise[] = [];

  for (const item of results as WgerTranslationItem[]) {
    if (!item || typeof item !== 'object') continue;
    const rawName = typeof item.name === 'string' ? stripHtmlTags(item.name) : '';
    const cleanName = rawName.slice(0, MAX_NAME_LEN).trim();
    if (cleanName.length < 2) continue;

    const normKey = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!normKey || seenNames.has(normKey)) continue;
    seenNames.add(normKey);

    const rawDesc = typeof item.description === 'string' ? stripHtmlTags(item.description) : '';
    const cleanDesc =
      rawDesc.length > MAX_INSTRUCTIONS_LEN
        ? `${rawDesc.slice(0, MAX_INSTRUCTIONS_LEN - 3).trim()}...`
        : rawDesc;

    const meta = inferExerciseMetadata(cleanName);
    const idNum = typeof item.id === 'number' ? item.id : out.length + 1;

    out.push({
      id: `wger_${idNum}`,
      name: cleanName,
      category: meta.category,
      equipment: meta.equipment,
      movementPattern: meta.movementPattern,
      instructions: cleanDesc || undefined,
      isCustom: false,
      createdAt: '',
    });
  }

  return out;
}

async function fetchWgerCatalog(): Promise<Exercise[]> {
  if (cachedWgerExercises) return cachedWgerExercises;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const resp = await fetch(WGER_ENGLISH_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`Online directory returned HTTP ${resp.status}`);
    }
    const json: unknown = await resp.json();
    const parsed = parseWgerResponse(json);
    cachedWgerExercises = parsed;
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

export async function searchOnlineExercises(
  query: string,
  existingLocalNames: Set<string>,
  limit = 15
): Promise<{ results: OnlineExerciseCandidate[]; error?: string }> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return { results: [] };
  }

  try {
    const catalog = await fetchWgerCatalog();
    const ranked = filterAndRankExercises(catalog, trimmed, { limit: limit * 2 });
    const deduped: OnlineExerciseCandidate[] = [];

    for (const ex of ranked) {
      const key = ex.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (existingLocalNames.has(key)) continue;
      const remoteId = parseInt(ex.id.replace('wger_', ''), 10) || deduped.length + 1;
      deduped.push({
        remoteId,
        name: ex.name,
        category: ex.category,
        equipment: ex.equipment,
        movementPattern: ex.movementPattern || 'Isolation',
        instructions: ex.instructions,
      });
      if (deduped.length >= limit) break;
    }

    return { results: deduped };
  } catch (err: any) {
    const isAbort = err?.name === 'AbortError';
    return {
      results: [],
      error: isAbort
        ? 'Online search timed out — create a custom exercise below instead.'
        : 'Offline or unable to reach online directory — create a custom exercise below instead.',
    };
  }
}

export async function importOnlineExercise(
  candidate: OnlineExerciseCandidate
): Promise<Exercise> {
  return ExerciseRepository.create({
    name: candidate.name.slice(0, MAX_NAME_LEN).trim(),
    category: candidate.category,
    equipment: candidate.equipment,
    movementPattern: candidate.movementPattern,
    instructions: candidate.instructions,
    isCustom: true,
  });
}
