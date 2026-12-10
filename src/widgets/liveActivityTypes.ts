export type LiveActivityMode = 'whole' | 'rest' | 'off';

export const LIVE_ACTIVITY_MODE_KEY = 'liveActivity.mode';
export const DEFAULT_LIVE_ACTIVITY_MODE: LiveActivityMode = 'whole';

export interface BerzerkRestActivityProps {
  workoutName: string;
  exerciseName: string;
  setLabel: string;
  isResting: boolean;
  restStartedAtMs: number;
  restEndsAtMs: number;
  workoutStartedAtMs: number;
  accentHex: string;
  bgHex?: string;
  secondaryHex?: string;
}
