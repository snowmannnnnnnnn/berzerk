import { Exercise } from '../types';

export interface ImportExerciseCandidate {
  id: string;
  name: string;
  equipment?: string;
  muscle?: string;
}

const ABBREVIATION_MAP: Record<string, string> = {
  db: 'dumbbell',
  dbs: 'dumbbell',
  bb: 'barbell',
  kb: 'kettlebell',
  ez: 'ez bar',
  ohp: 'overhead press',
  rdl: 'romanian deadlift',
  sldl: 'stiff leg deadlift',
  inc: 'incline',
  dec: 'decline',
  ext: 'extension',
  exts: 'extension',
  tri: 'tricep',
  bi: 'bicep',
  bw: 'bodyweight',
  mach: 'machine',
  cbl: 'cable',
  alt: 'alternating',
  sa: 'single arm',
  sl: 'single leg',
};

const SINGULAR_MAP: Record<string, string> = {
  presses: 'press',
  curls: 'curl',
  rows: 'row',
  raises: 'raise',
  flyes: 'fly',
  flys: 'fly',
  pulldowns: 'pulldown',
  pushdowns: 'pushdown',
  extensions: 'extension',
  squats: 'squat',
  lunges: 'lunge',
  deadlifts: 'deadlift',
  shrugs: 'shrug',
  crunches: 'crunch',
  dips: 'dip',
  pullups: 'pull up',
  chinups: 'chin up',
  pushups: 'push up',
};

const STOP_WORDS = new Set(['with', 'on', 'the', 'of', 'a', 'an', 'and', 'to', 'for']);

export function normalizeExerciseName(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const expanded = cleaned
    .split(' ')
    .map((tok) => ABBREVIATION_MAP[tok] || SINGULAR_MAP[tok] || tok)
    .join(' ');

  return expanded
    .replace(/\bpull\s+ups?\b/g, 'pull up')
    .replace(/\bchin\s+ups?\b/g, 'chin up')
    .replace(/\bpush\s+ups?\b/g, 'push up')
    .replace(/\s+/g, ' ')
    .trim();
}

function getMeaningfulTokens(normalizedName: string): Set<string> {
  const tokens = normalizedName
    .split(' ')
    .filter((t) => t.length > 0 && !STOP_WORDS.has(t));
  return new Set(tokens);
}

function normalizeEquip(raw?: string): string {
  if (!raw) return '';
  return raw.toLowerCase().trim();
}

/**
 * Matches an imported plan exercise definition against the existing exercise database,
 * strongly preferring built-in catalog exercises (isCustom === false) over custom ones
 * so imported plans link cleanly to real catalog entries without spawning "Custom" tags.
 */
export function matchCatalogExercise(
  def: ImportExerciseCandidate,
  existingExercises: Exercise[]
): Exercise | null {
  if (existingExercises.length === 0) return null;

  // Sort so built-in catalog exercises (isCustom === false) always win ties
  const ordered = [...existingExercises].sort((a, b) => Number(Boolean(a.isCustom)) - Number(Boolean(b.isCustom)));

  // Pass 1: Exact ID match (only if it's a built-in catalog entry; if custom, still check if a catalog name match exists)
  const exactIdMatch = ordered.find((e) => e.id === def.id);
  if (exactIdMatch && !exactIdMatch.isCustom) {
    return exactIdMatch;
  }

  const targetNorm = normalizeExerciseName(def.name);
  if (!targetNorm) return exactIdMatch || null;

  // Pass 2: Exact normalized name match (preferring built-in catalog entries)
  const exactNameMatch = ordered.find((e) => normalizeExerciseName(e.name) === targetNorm);
  if (exactNameMatch) {
    return exactNameMatch;
  }

  // Pass 3: High-confidence token-set similarity (handles e.g. "Incline DB Bench Press" <-> "Incline Dumbbell Press")
  const targetTokens = getMeaningfulTokens(targetNorm);
  if (targetTokens.size === 0) return exactIdMatch || null;

  const targetEquip = normalizeEquip(def.equipment);
  let bestCandidate: Exercise | null = null;
  let bestScore = 0;

  for (const candidate of ordered) {
    const candNorm = normalizeExerciseName(candidate.name);
    const candTokens = getMeaningfulTokens(candNorm);
    if (candTokens.size === 0) continue;

    let intersection = 0;
    for (const t of targetTokens) {
      if (candTokens.has(t)) intersection++;
    }
    if (intersection === 0) continue;

    const union = new Set([...targetTokens, ...candTokens]).size;
    let score = intersection / union;

    // Bonus if equipment matches and all shorter-set tokens are contained
    const minSize = Math.min(targetTokens.size, candTokens.size);
    const subsetRatio = intersection / minSize;
    const equipMatches = targetEquip.length > 0 && normalizeEquip(candidate.equipment) === targetEquip;

    if (subsetRatio === 1 && minSize >= 2 && equipMatches) {
      score = Math.max(score, 0.85);
    } else if (equipMatches) {
      score += 0.05;
    }

    // Small preference for built-in catalog exercises
    if (!candidate.isCustom) {
      score += 0.03;
    }

    if (score > bestScore) {
      bestScore = score;
      bestCandidate = candidate;
    }
  }

  if (bestCandidate && bestScore >= 0.78) {
    return bestCandidate;
  }

  return exactIdMatch || null;
}
