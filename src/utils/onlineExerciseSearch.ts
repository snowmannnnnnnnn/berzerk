import { EquipmentType, Exercise, MovementPattern, MuscleGroup } from '../types';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import { filterAndRankExercises, inferExerciseMetadata } from './exerciseSearch';

const WGER_ENGLISH_URL = 'https://wger.de/api/v2/exercise-translation/?language=2&limit=1000';
const FETCH_TIMEOUT_MS = 15000;
const WGER_CACHE_KEY = 'online_wger_cache_v1';
const WGER_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_NAME_LEN = 120;
const MAX_INSTRUCTIONS_LEN = 360;

export interface OnlineExerciseCandidate {
  remoteId: number;
  name: string;
  category: MuscleGroup;
  equipment: EquipmentType;
  movementPattern: MovementPattern;
  secondaryMuscles?: string;
  instructions?: string;
}

interface PersistedWgerItem {
  id: number;
  name: string;
  desc?: string;
}

interface PersistedWgerCache {
  fetchedAt: number;
  items: PersistedWgerItem[];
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

function normalizeWgerName(raw: string): string {
  return stripHtmlTags(raw)
    .replace(/\s*\((?:custom|user|test)\)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .slice(0, MAX_NAME_LEN)
    .trim();
}

function wgerItemToExercise(id: number, name: string, desc?: string): Exercise {
  const meta = inferExerciseMetadata(name);
  return {
    id: `wger_${id}`,
    name,
    category: meta.category,
    equipment: meta.equipment,
    movementPattern: meta.movementPattern,
    instructions: desc || undefined,
    isCustom: false,
    createdAt: '',
  };
}

export function parseWgerResponse(payload: unknown): Exercise[] {
  if (!payload || typeof payload !== 'object') return [];
  const results = (payload as { results?: unknown }).results;
  if (!Array.isArray(results)) return [];

  const seenNames = new Set<string>();
  const out: Exercise[] = [];

  for (const item of results as WgerTranslationItem[]) {
    if (!item || typeof item !== 'object') continue;
    const cleanName = typeof item.name === 'string' ? normalizeWgerName(item.name) : '';
    if (cleanName.length < 2) continue;

    const normKey = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!normKey || seenNames.has(normKey)) continue;
    seenNames.add(normKey);

    const rawDesc = typeof item.description === 'string' ? stripHtmlTags(item.description) : '';
    const cleanDesc =
      rawDesc.length > MAX_INSTRUCTIONS_LEN
        ? `${rawDesc.slice(0, MAX_INSTRUCTIONS_LEN - 3).trim()}...`
        : rawDesc;

    const idNum = typeof item.id === 'number' ? item.id : out.length + 1;
    out.push(wgerItemToExercise(idNum, cleanName, cleanDesc || undefined));
  }

  return out;
}

class HttpStatusError extends Error {
  status: number;
  constructor(status: number) {
    super(`Online directory returned HTTP ${status}`);
    this.name = 'HttpStatusError';
    this.status = status;
  }
}

async function fetchWgerOnce(): Promise<Exercise[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const resp = await fetch(WGER_ENGLISH_URL, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'BERZERK/1.0',
      },
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new HttpStatusError(resp.status);
    }
    const json: unknown = await resp.json();
    return parseWgerResponse(json);
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWgerCatalog(): Promise<Exercise[]> {
  if (cachedWgerExercises && cachedWgerExercises.length > 0) {
    return cachedWgerExercises;
  }

  let stalePersisted: Exercise[] | null = null;
  try {
    const persisted = await SettingsRepository.getJSON<PersistedWgerCache | null>(
      WGER_CACHE_KEY,
      null
    );
    if (persisted && Array.isArray(persisted.items) && persisted.items.length > 0) {
      const hydrated = persisted.items
        .filter((it) => it && typeof it.id === 'number' && typeof it.name === 'string')
        .map((it) => wgerItemToExercise(it.id, it.name, it.desc));
      if (hydrated.length > 0) {
        if (typeof persisted.fetchedAt === 'number' && Date.now() - persisted.fetchedAt < WGER_CACHE_TTL_MS) {
          cachedWgerExercises = hydrated;
          return hydrated;
        }
        stalePersisted = hydrated;
      }
    }
  } catch {
    // Non-fatal: proceed to network fetch
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const parsed = await fetchWgerOnce();
      cachedWgerExercises = parsed;

      // Persist compact ~120KB snapshot for 7 days (non-blocking)
      if (parsed.length > 0) {
        const compact: PersistedWgerCache = {
          fetchedAt: Date.now(),
          items: parsed.slice(0, 1000).map((ex) => ({
            id: parseInt(ex.id.replace('wger_', ''), 10) || 0,
            name: ex.name,
            ...(ex.instructions ? { desc: ex.instructions.slice(0, 180) } : {}),
          })),
        };
        SettingsRepository.setJSON(WGER_CACHE_KEY, compact).catch(() => {});
      }

      return parsed;
    } catch (err) {
      lastErr = err;
      const isClientHttp = err instanceof HttpStatusError && err.status >= 400 && err.status < 500;
      if (attempt === 0 && !isClientHttp) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
    }
  }

  if (stalePersisted && stalePersisted.length > 0) {
    cachedWgerExercises = stalePersisted;
    return stalePersisted;
  }

  throw lastErr;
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
    const ranked = filterAndRankExercises(catalog, trimmed, { limit: limit * 4 });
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
        secondaryMuscles: ex.secondaryMuscles,
        instructions: ex.instructions,
      });
      if (deduped.length >= limit) break;
    }

    return { results: deduped };
  } catch (err: any) {
    const isAbort = err?.name === 'AbortError';
    const isHttp = err instanceof HttpStatusError;
    return {
      results: [],
      error: isAbort
        ? 'Timed out reaching online directory — tap Retry or create a custom exercise below.'
        : isHttp
        ? `${err.message} — tap Retry or create a custom exercise below.`
        : 'Offline or unable to reach online directory — tap Retry or create a custom exercise below.',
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
    secondaryMuscles: candidate.secondaryMuscles,
    instructions: candidate.instructions,
    isCustom: true,
  });
}
