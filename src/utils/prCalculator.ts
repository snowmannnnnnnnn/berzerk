/**
 * Calculates estimated 1-Rep Max using standard Brzycki and Epley equations
 */
export const calculate1RM = (weight: number, reps: number): number => {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;

  // Epley Formula: 1RM = Weight * (1 + 0.0333 * Reps)
  const epley = weight * (1 + 0.0333 * reps);

  // Brzycki Formula: 1RM = Weight / (1.0278 - 0.0278 * Reps) (for reps <= 10)
  let brzycki = weight;
  if (reps < 37) {
    brzycki = weight / (1.0278 - 0.0278 * reps);
  }

  // Use average of both for balanced prediction
  const average = (epley + brzycki) / 2;
  return Math.round(average * 10) / 10;
};

/**
 * Calculates theoretical rep max for a target rep target (e.g. 3RM, 5RM, 10RM) given 1RM
 */
export const calculateRepMax = (oneRepMax: number, targetReps: number): number => {
  if (oneRepMax <= 0 || targetReps <= 0) return 0;
  if (targetReps === 1) return oneRepMax;

  // Inverse Brzycki
  const targetWeight = oneRepMax * (1.0278 - 0.0278 * targetReps);
  return Math.max(0, Math.round(targetWeight * 10) / 10);
};

/**
 * Calculates total volume (Tonnage = sum of weight * reps)
 */
export const calculateSetVolume = (weight: number, reps: number): number => {
  return Math.max(0, weight * reps);
};

/**
 * Formats cumulative tonnage cleanly in kg, switching to tonnes for 100,000+ kg when enabled
 */
export const formatVolume = (
  volumeKg: number,
  options?: { allowTonnes?: boolean }
): string => {
  const rounded = Math.max(0, Math.round(volumeKg));
  if (options?.allowTonnes && rounded >= 100000) {
    return `${(rounded / 1000).toFixed(1)} t`;
  }
  return `${rounded.toLocaleString('en-US')} kg`;
};
