import { ArrowUpFromLine, BicepsFlexed, Footprints, Dumbbell, Flame, HeartPulse } from 'lucide-react-native';
import { getActiveThemeColors, ThemeColors } from '../theme/colors';
import { getContrastTextColor } from '../theme/palettes';

export const getGroupName = (routineName: string): string => {
  const first = routineName.trim().split(/\s+/)[0];
  return first || 'Workout';
};

export interface GroupStyle {
  icon: typeof Dumbbell;
  color: string;
  textColor: string;
}

const KNOWN_SPLIT_SLOT: Record<string, { slot: number; icon: typeof Dumbbell }> = {
  push: { slot: 0, icon: ArrowUpFromLine },
  upper: { slot: 0, icon: ArrowUpFromLine },
  chest: { slot: 0, icon: ArrowUpFromLine },
  pull: { slot: 1, icon: BicepsFlexed },
  back: { slot: 1, icon: BicepsFlexed },
  legs: { slot: 2, icon: Footprints },
  leg: { slot: 2, icon: Footprints },
  lower: { slot: 2, icon: Footprints },
  arms: { slot: 3, icon: BicepsFlexed },
  biceps: { slot: 3, icon: BicepsFlexed },
  triceps: { slot: 3, icon: BicepsFlexed },
  shoulders: { slot: 4, icon: Dumbbell },
  delts: { slot: 4, icon: Dumbbell },
  core: { slot: 5, icon: Flame },
  abs: { slot: 5, icon: Flame },
  cardio: { slot: 6, icon: HeartPulse },
  conditioning: { slot: 6, icon: HeartPulse },
  full: { slot: 6, icon: Dumbbell },
};

export const getGroupStyle = (
  group: string,
  paletteColors?: ThemeColors,
  orderedGroups?: string[]
): GroupStyle => {
  const c = paletteColors || getActiveThemeColors();
  const ramp = c.splitColors;
  const key = group.trim().toLowerCase();

  const known = KNOWN_SPLIT_SLOT[key];
  const icon = known ? known.icon : Dumbbell;

  // If caller provides the active plan's ordered unique groups, assign 0..6 sequentially
  // so up to 7 distinct training splits never collide.
  if (orderedGroups && orderedGroups.length > 0) {
    const idx = orderedGroups.findIndex((g) => g.trim().toLowerCase() === key);
    if (idx >= 0) {
      const color = ramp[idx % ramp.length];
      return { icon, color, textColor: getContrastTextColor(color) };
    }
  }

  if (known) {
    const color = ramp[known.slot % ramp.length];
    return { icon, color, textColor: getContrastTextColor(color) };
  }

  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  const color = ramp[hash % ramp.length];
  return {
    icon,
    color,
    textColor: getContrastTextColor(color),
  };
};
