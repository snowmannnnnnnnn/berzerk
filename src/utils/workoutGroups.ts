import { ArrowUpFromLine, BicepsFlexed, Footprints, Dumbbell } from 'lucide-react-native';
import { Colors } from '../theme/colors';

export const getGroupName = (routineName: string): string => {
  const first = routineName.trim().split(/\s+/)[0];
  return first || 'Workout';
};

export interface GroupStyle {
  icon: typeof Dumbbell;
  color: string;
  textColor: string;
}

const KNOWN_GROUPS: Record<string, GroupStyle> = {
  push: { icon: ArrowUpFromLine, color: Colors.primary, textColor: Colors.buttonText },
  pull: { icon: BicepsFlexed, color: Colors.accent, textColor: Colors.buttonText },
  legs: { icon: Footprints, color: Colors.peach, textColor: Colors.buttonText },
  leg: { icon: Footprints, color: Colors.peach, textColor: Colors.buttonText },
  lower: { icon: Footprints, color: Colors.peach, textColor: Colors.buttonText },
  upper: { icon: ArrowUpFromLine, color: Colors.primary, textColor: Colors.buttonText },
};

const FALLBACK_PALETTE = [Colors.sky, Colors.accent, Colors.peach, Colors.primary];

export const getGroupStyle = (group: string): GroupStyle => {
  const key = group.trim().toLowerCase();
  if (KNOWN_GROUPS[key]) {
    return KNOWN_GROUPS[key];
  }
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return {
    icon: Dumbbell,
    color: FALLBACK_PALETTE[hash % FALLBACK_PALETTE.length],
    textColor: Colors.buttonText,
  };
};
