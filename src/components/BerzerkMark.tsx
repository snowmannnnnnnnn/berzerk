import React from 'react';
import Svg, { Polygon } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

interface BerzerkMarkProps {
  size?: number;
  color?: string;
  accentColor?: string;
}

/**
 * Mathematically engineered BERZERK "B / negative-space Z" emblem.
 * Automatically adapts its accent slash to the active Team Livery.
 */
export const BerzerkMark: React.FC<BerzerkMarkProps> = ({
  size = 24,
  color,
  accentColor,
}) => {
  const { colors, paletteId } = useTheme();
  const fg = color || colors.text;
  const accent =
    accentColor ||
    (paletteId === 'triax' ? colors.hazard : colors.primary);

  return (
    <Svg width={size} height={size} viewBox="196 184 632 656">
      {/* Piece 1: Top-left disconnected hook */}
      <Polygon
        points="216,204 526,204 640,318 340,318 340,410 216,410"
        fill={fg}
      />
      {/* Piece 2: Upper-right chamfered racing bowl wall */}
      <Polygon
        points="591,204 712,204 792,284 792,400 748,444 682,378 682,295"
        fill={accent}
      />
      {/* Piece 3: Lower Z-diagonal + bottom B bowl */}
      <Polygon
        points="216,540 300,456 469.7,456 340,585.7 340,706 638.3,706 684,660.3 684,608.5 623.5,548 442.8,548 616,374.8 808,566.8 808,704 692,820 216,820"
        fill={fg}
      />
    </Svg>
  );
};
