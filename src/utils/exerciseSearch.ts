import { EquipmentType, Exercise, MovementPattern, MuscleGroup } from '../types';

const TOKEN_SYNONYMS: Record<string, string[]> = {
  db: ['dumbbell'],
  dumbel: ['dumbbell'],
  dumbell: ['dumbbell'],
  dumbels: ['dumbbell'],
  dumbells: ['dumbbell'],
  bb: ['barbell'],
  barbel: ['barbell'],
  ez: ['ez', 'ezbar', 'curl'],
  ohp: ['overhead', 'press'],
  rdl: ['romanian', 'deadlift'],
  ext: ['extension'],
  exten: ['extension'],
  extention: ['extension'],
  extentions: ['extension'],
  extensions: ['extension'],
  tricep: ['triceps'],
  triceps: ['tricep'],
  ticep: ['tricep', 'triceps'],
  ticeps: ['tricep', 'triceps'],
  tri: ['tricep', 'triceps'],
  bicep: ['biceps'],
  biceps: ['bicep'],
  bi: ['bicep', 'biceps'],
  ham: ['hamstrings', 'hamstring', 'leg'],
  hams: ['hamstrings', 'hamstring', 'leg'],
  hamstring: ['hamstrings', 'leg'],
  hamstrings: ['hamstring', 'leg'],
  quad: ['quadriceps', 'quads'],
  quads: ['quadriceps', 'quad'],
  lat: ['lats', 'back', 'pulldown'],
  lats: ['lat', 'back', 'pulldown'],
  delt: ['delts', 'shoulders', 'shoulder'],
  delts: ['delt', 'shoulders', 'shoulder'],
  pec: ['pecs', 'chest'],
  pecs: ['pec', 'chest'],
  inc: ['incline'],
  dec: ['decline'],
  std: ['standing'],
  pulldown: ['pulldown', 'pull'],
  pushdown: ['pushdown', 'push'],
  pullup: ['pullup', 'pull'],
  pushup: ['pushup', 'push'],
  calf: ['calves'],
  calves: ['calf'],
  ab: ['abs', 'abdominals'],
  abs: ['ab', 'abdominals'],
  glute: ['glutes'],
  glutes: ['glute'],
  flye: ['fly'],
  flyes: ['fly'],
  flies: ['fly'],
};

const normalizeStr = (input: string): string =>
  input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const tokenize = (input: string): string[] => {
  const norm = normalizeStr(input);
  return norm ? norm.split(' ') : [];
};

/**
 * Lightweight 1-edit-distance check for typo tolerance on tokens >= 5 chars.
 */
const isWithinOneEdit = (a: string, b: string): boolean => {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (a === b) return true;

  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else {
      edits++;
      if (edits > 1) return false;
      if (la > lb) i++;
      else if (lb > la) j++;
      else {
        i++;
        j++;
      }
    }
  }
  if (i < la || j < lb) edits++;
  return edits <= 1;
};

const tokenMatchesWord = (token: string, word: string): boolean => {
  if (word.includes(token)) return true;
  if (token.length >= 5 && word.length >= 4) {
    if (isWithinOneEdit(token, word)) return true;
    if (word.length > token.length && isWithinOneEdit(token, word.slice(0, token.length))) {
      return true;
    }
  }
  return false;
};

const expandToken = (token: string): string[] => {
  const syns = TOKEN_SYNONYMS[token];
  return syns ? [token, ...syns] : [token];
};

export interface RankedExerciseOptions {
  frequentIds?: Set<string>;
  category?: MuscleGroup | 'All';
  excludeId?: string;
  limit?: number;
}

export function scoreExerciseMatch(exercise: Exercise, queryTokens: string[]): number {
  if (queryTokens.length === 0) return 1;

  const nameNorm = normalizeStr(exercise.name);
  const nameWords = nameNorm.split(' ');
  const metaNorm = normalizeStr(
    `${exercise.category} ${exercise.equipment} ${exercise.secondaryMuscles || ''} ${exercise.movementPattern || ''}`
  );
  const allWords = [...nameWords, ...metaNorm.split(' ')];

  let score = 0;
  for (const rawToken of queryTokens) {
    const candidates = expandToken(rawToken);
    let bestTokenScore = 0;

    for (const cand of candidates) {
      if (nameWords.some((w) => w === cand)) {
        bestTokenScore = Math.max(bestTokenScore, 10);
      } else if (nameWords.some((w) => w.startsWith(cand))) {
        bestTokenScore = Math.max(bestTokenScore, 8);
      } else if (nameWords.some((w) => tokenMatchesWord(cand, w))) {
        bestTokenScore = Math.max(bestTokenScore, 6);
      } else if (allWords.some((w) => tokenMatchesWord(cand, w))) {
        bestTokenScore = Math.max(bestTokenScore, 3);
      }
    }

    if (bestTokenScore === 0) return 0;
    score += bestTokenScore;
  }

  // Bonus if full query phrase appears directly inside the name
  const joined = queryTokens.join(' ');
  if (nameNorm.startsWith(joined)) score += 15;
  else if (nameNorm.includes(joined)) score += 8;

  return score;
}

export function matchesExerciseQuery(exercise: Exercise, rawQuery: string): boolean {
  const tokens = tokenize(rawQuery);
  if (tokens.length === 0) return true;
  return scoreExerciseMatch(exercise, tokens) > 0;
}

/**
 * Filters, ranks, and caps exercises for fast, battery-friendly rendering.
 * When the query is empty, frequently used / active-routine exercises appear first,
 * followed by curated staples (non-fdb IDs) and the full catalog.
 */
export function filterAndRankExercises(
  exercises: Exercise[],
  rawQuery: string,
  options: RankedExerciseOptions = {}
): Exercise[] {
  const { frequentIds, category, excludeId, limit } = options;
  const tokens = tokenize(rawQuery);
  const hasQuery = tokens.length > 0;

  const scored: { ex: Exercise; score: number }[] = [];

  for (const ex of exercises) {
    if (excludeId && ex.id === excludeId) continue;
    if (category && category !== 'All' && ex.category !== category) continue;

    if (!hasQuery) {
      let baseScore = 1;
      if (frequentIds?.has(ex.id)) baseScore += 100;
      else if (ex.isCustom) baseScore += 60;
      else if (!ex.id.startsWith('ex_fdb_')) baseScore += 30;
      scored.push({ ex, score: baseScore });
      continue;
    }

    const matchScore = scoreExerciseMatch(ex, tokens);
    if (matchScore > 0) {
      let total = matchScore;
      if (frequentIds?.has(ex.id)) total += 12;
      if (!ex.id.startsWith('ex_fdb_')) total += 4;
      scored.push({ ex, score: total });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.ex.name.localeCompare(b.ex.name);
  });

  const sliced = limit && limit > 0 ? scored.slice(0, limit) : scored;
  return sliced.map((s) => s.ex);
}

/**
 * Infers BERZERK MuscleGroup, EquipmentType, and MovementPattern from an exercise name
 * (used for 1-tap online import and instant custom exercise creation).
 */
export function inferExerciseMetadata(
  name: string,
  hintCategory?: string
): {
  category: MuscleGroup;
  equipment: EquipmentType;
  movementPattern: MovementPattern;
} {
  const text = `${name} ${hintCategory || ''}`.toLowerCase();

  let category: MuscleGroup = 'Full Body';
  if (/tricep|ticep|pushdown|skull\s*crush|kickback|french\s*press|jm\s*press|overhead.*ext/.test(text)) {
    category = 'Triceps';
  } else if (/bicep|hammer\s*curl|preacher|spider\s*curl|bayesian|concentration\s*curl|barbell\s*curl|dumbbell\s*curl|cable\s*curl|ez.*curl/.test(text)) {
    category = 'Biceps';
  } else if (/forearm|wrist\s*curl|reverse\s*curl|farmer/.test(text)) {
    category = 'Forearms';
  } else if (/hamstring|leg\s*curl|romanian|rdl|nordic|good\s*morning|stiff\s*leg/.test(text)) {
    category = 'Hamstrings';
  } else if (/quad|squat|leg\s*press|leg\s*ext|lunge|split\s*squat|sissy|step\s*up/.test(text)) {
    category = 'Quadriceps';
  } else if (/glute|hip\s*thrust|hip\s*abduct|hip\s*adduct|glute\s*bridge|kickback.*leg/.test(text)) {
    category = 'Glutes';
  } else if (/calf|calves|soleus|tibialis/.test(text)) {
    category = 'Calves';
  } else if (/chest|bench|pec|fly|push\s*up|pushup|dip/.test(text)) {
    category = 'Chest';
  } else if (/back|lat|row|pulldown|pull\s*up|pullup|chin\s*up|chinup|deadlift|shrug|trap|rack\s*pull|hyperext/.test(text)) {
    category = 'Back';
  } else if (/shoulder|delt|overhead\s*press|ohp|military|lateral\s*raise|front\s*raise|face\s*pull|arnold|upright\s*row/.test(text)) {
    category = 'Shoulders';
  } else if (/ab\b|abs|core|crunch|plank|leg\s*raise|sit\s*up|situp|russian\s*twist|woodchop|pallof|dead\s*bug/.test(text)) {
    category = 'Abs';
  } else if (/run|sprint|bike|cycling|row\s*erg|cardio|treadmill|jump\s*rope|burpee/.test(text)) {
    category = 'Cardio';
  }

  let equipment: EquipmentType = 'Other';
  if (/smith/.test(text)) equipment = 'Smith Machine';
  else if (/cable|rope|pulley|pushdown|pulldown|bayesian|katana|face\s*pull/.test(text)) equipment = 'Cable';
  else if (/ez[\s-]*bar|e-z/.test(text)) equipment = 'EZ Bar';
  else if (/dumbbell|dumbel|\bdb\b/.test(text)) equipment = 'Dumbbell';
  else if (/barbell|\bbb\b|deadlift|back\s*squat|front\s*squat|ohp/.test(text)) equipment = 'Barbell';
  else if (/kettlebell|\bkb\b/.test(text)) equipment = 'Kettlebell';
  else if (/band/.test(text)) equipment = 'Bands';
  else if (/machine|pec\s*deck|hack\s*squat|pendulum|leg\s*press|leg\s*curl|leg\s*ext|hamstring\s*curl|preacher\s*machine|adductor|abductor/.test(text)) {
    equipment = 'Machine';
  } else if (/bodyweight|push\s*up|pull\s*up|chin\s*up|dip|plank|hanging|nordic|sit\s*up/.test(text)) {
    equipment = 'Bodyweight';
  }

  let movementPattern: MovementPattern = 'Isolation';
  if (category === 'Abs') movementPattern = 'Core';
  else if (/squat|leg\s*press/.test(text)) movementPattern = 'Squat';
  else if (/lunge|split\s*squat|step\s*up/.test(text)) movementPattern = 'Lunge';
  else if (/deadlift|rdl|hip\s*thrust|good\s*morning|swing/.test(text)) movementPattern = 'Hinge';
  else if (/carry|farmer/.test(text)) movementPattern = 'Carry';
  else if (/pulldown|pull\s*up|chin\s*up/.test(text)) movementPattern = 'Vertical Pull';
  else if (/row|face\s*pull/.test(text)) movementPattern = 'Horizontal Pull';
  else if (/shoulder\s*press|overhead\s*press|ohp|military|arnold|dip/.test(text)) movementPattern = 'Vertical Push';
  else if (/bench|chest\s*press|push\s*up/.test(text)) movementPattern = 'Horizontal Push';

  return { category, equipment, movementPattern };
}
