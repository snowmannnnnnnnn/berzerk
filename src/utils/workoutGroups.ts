import { ArrowUpFromLine, BicepsFlexed, Footprints, Dumbbell } from 'lucide-react-native';
import { getActiveThemeColors, ThemeColors } from '../theme/colors';

export const getGroupName = (routineName: string): string => {
  const first = routineName.trim().split(/\s+/)[0];
  return first || 'Workout';
};

export interface GroupStyle {
  icon: typeof Dumbbell;
  color: string;
  textColor: string;
}

export const getGroupStyle = (group: string, paletteColors?: ThemeColors): GroupStyle => {
  const c = paletteColors || getActiveThemeColors();
  const key = group.trim().toLowerCase();

  if (key === 'push' || key === 'upper') {
    return { icon: ArrowUpFromLine, color: c.heroCardBg, textColor: c.heroCardText };
  }
  if (key === 'pull') {
    return { icon: BicepsFlexed, color: c.accent, textColor: c.buttonText };
  }
  if (key === 'legs' || key === 'leg' || key === 'lower') {
    return { icon: Footprints, color: c.peach, textColor: c.buttonText };
  }

  const fallback = [c.sky, c.accent, c.peach, c.primary];
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return {
    icon: Dumbbell,
    color: fallback[hash % fallback.length],
    textColor: c.buttonText,
  };
};
