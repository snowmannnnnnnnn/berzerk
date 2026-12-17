import { Dumbbell } from 'lucide-react-native';
import {
  ArmsSplitIcon,
  CardioSplitIcon,
  CoreSplitIcon,
  LegsSplitIcon,
  PullSplitIcon,
  PushSplitIcon,
  ShouldersSplitIcon,
  SplitIconComponent,
} from '../components/SplitIcons';
import { getActiveThemeColors, ThemeColors } from '../theme/colors';
import { getContrastTextColor } from '../theme/palettes';
import { SplitIconKey } from '../types';

export const getGroupName = (routineName: string): string => {
  const first = routineName.trim().split(/\s+/)[0];
  return first || 'Workout';
};

export interface GroupStyle {
  icon: SplitIconComponent;
  color: string;
  textColor: string;
}

export interface SplitIconOption {
  key: SplitIconKey;
  label: string;
  icon: SplitIconComponent;
}

export const SPLIT_ICON_OPTIONS: SplitIconOption[] = [
  { key: 'push', label: 'Push', icon: PushSplitIcon },
  { key: 'pull', label: 'Pull', icon: PullSplitIcon },
  { key: 'legs', label: 'Legs', icon: LegsSplitIcon },
  { key: 'arms', label: 'Arms', icon: ArmsSplitIcon },
  { key: 'shoulders', label: 'Shoulders', icon: ShouldersSplitIcon },
  { key: 'core', label: 'Core', icon: CoreSplitIcon },
  { key: 'cardio', label: 'Cardio', icon: CardioSplitIcon },
  { key: 'full', label: 'Full', icon: Dumbbell },
];

const ICON_BY_KEY = new Map<string, SplitIconComponent>(
  SPLIT_ICON_OPTIONS.map((opt) => [opt.key, opt.icon])
);

const KNOWN_SPLIT_SLOT: Record<string, { slot: number; icon: SplitIconComponent }> = {
  push: { slot: 0, icon: PushSplitIcon },
  upper: { slot: 0, icon: PushSplitIcon },
  chest: { slot: 0, icon: PushSplitIcon },
  pull: { slot: 1, icon: PullSplitIcon },
  back: { slot: 1, icon: PullSplitIcon },
  legs: { slot: 2, icon: LegsSplitIcon },
  leg: { slot: 2, icon: LegsSplitIcon },
  lower: { slot: 2, icon: LegsSplitIcon },
  arms: { slot: 3, icon: ArmsSplitIcon },
  biceps: { slot: 3, icon: ArmsSplitIcon },
  triceps: { slot: 3, icon: ArmsSplitIcon },
  shoulders: { slot: 4, icon: ShouldersSplitIcon },
  delts: { slot: 4, icon: ShouldersSplitIcon },
  core: { slot: 5, icon: CoreSplitIcon },
  abs: { slot: 5, icon: CoreSplitIcon },
  cardio: { slot: 6, icon: CardioSplitIcon },
  conditioning: { slot: 6, icon: CardioSplitIcon },
  full: { slot: 6, icon: Dumbbell },
};

export const resolveSplitIcon = (
  iconKey?: SplitIconKey | string | null,
  routineName?: string
): SplitIconComponent => {
  if (iconKey) {
    const matched = ICON_BY_KEY.get(iconKey.trim().toLowerCase());
    if (matched) return matched;
  }
  const key = getGroupName(routineName || '').trim().toLowerCase();
  return KNOWN_SPLIT_SLOT[key]?.icon || Dumbbell;
};

export const getGroupStyle = (
  group: string,
  paletteColors?: ThemeColors,
  orderedGroups?: string[],
  iconKeyOverride?: SplitIconKey | string | null
): GroupStyle => {
  const c = paletteColors || getActiveThemeColors();
  const ramp = c.splitColors;
  const key = group.trim().toLowerCase();

  const known = KNOWN_SPLIT_SLOT[key];
  const overrideIcon = iconKeyOverride
    ? ICON_BY_KEY.get(iconKeyOverride.trim().toLowerCase())
    : undefined;
  const icon = overrideIcon || (known ? known.icon : Dumbbell);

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
