import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export interface SplitIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export type SplitIconComponent = React.ComponentType<SplitIconProps>;

function getStrokeProps(color: string, strokeWidth: number) {
  return {
    fill: 'none' as const,
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
}

/** Loaded Olympic barbell with upward press arrow (Push / Upper / Chest). */
export const PushSplitIcon: SplitIconComponent = React.memo(
  ({ size = 24, color = '#FFFFFF', strokeWidth = 2 }) => {
    const sp = getStrokeProps(color, strokeWidth);
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M9 7.5L12 4.2L15 7.5" {...sp} />
        <Path d="M12 4.2V11.5" {...sp} />
        <Path d="M3.5 15.8H20.5" {...sp} />
        <Rect x={5.2} y={12.2} width={2.4} height={7.2} rx={0.8} {...sp} />
        <Rect x={16.4} y={12.2} width={2.4} height={7.2} rx={0.8} {...sp} />
        <Path d="M3 13.8V17.8M21 13.8V17.8" {...sp} />
      </Svg>
    );
  }
);

/** Cambered lat-pulldown bar on center cable with twin downward pull arrows (Pull / Back). */
export const PullSplitIcon: SplitIconComponent = React.memo(
  ({ size = 24, color = '#FFFFFF', strokeWidth = 2 }) => {
    const sp = getStrokeProps(color, strokeWidth);
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 3.5V8" {...sp} />
        <Path d="M4.5 9.5C6.5 7.5 17.5 7.5 19.5 9.5" {...sp} />
        <Path d="M7.5 10.5V18M16.5 10.5V18" {...sp} />
        <Path d="M5.5 15.5L7.5 18L9.5 15.5" {...sp} />
        <Path d="M14.5 15.5L16.5 18L18.5 15.5" {...sp} />
      </Svg>
    );
  }
);

/** Loaded squat barbell over wide angled rack uprights (Legs / Lower). */
export const LegsSplitIcon: SplitIconComponent = React.memo(
  ({ size = 24, color = '#FFFFFF', strokeWidth = 2 }) => {
    const sp = getStrokeProps(color, strokeWidth);
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M4 7.5H20" {...sp} />
        <Rect x={5.5} y={4.5} width={2.4} height={6} rx={0.7} {...sp} />
        <Rect x={16.1} y={4.5} width={2.4} height={6} rx={0.7} {...sp} />
        <Path d="M9.2 10.8L6.5 20M14.8 10.8L17.5 20" {...sp} />
        <Path d="M4.8 20H8.8M15.2 20H19.2" {...sp} />
      </Svg>
    );
  }
);

/** Loaded cambered EZ-curl bar (Arms / Biceps / Triceps). */
export const ArmsSplitIcon: SplitIconComponent = React.memo(
  ({ size = 24, color = '#FFFFFF', strokeWidth = 2 }) => {
    const sp = getStrokeProps(color, strokeWidth);
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M4 12H7.2L9.5 9.5L12 12L14.5 9.5L16.8 12H20" {...sp} />
        <Rect x={5} y={7} width={2.2} height={10} rx={0.7} {...sp} />
        <Rect x={16.8} y={7} width={2.2} height={10} rx={0.7} {...sp} />
        <Path d="M3 9.5V14.5M21 9.5V14.5" {...sp} />
      </Svg>
    );
  }
);

/** Twin upright overhead-press dumbbells (Shoulders / Delts). */
export const ShouldersSplitIcon: SplitIconComponent = React.memo(
  ({ size = 24, color = '#FFFFFF', strokeWidth = 2 }) => {
    const sp = getStrokeProps(color, strokeWidth);
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M7.5 6.5V17.5M16.5 6.5V17.5" {...sp} />
        <Rect x={5} y={4.5} width={5} height={2.6} rx={0.8} {...sp} />
        <Rect x={5} y={16.9} width={5} height={2.6} rx={0.8} {...sp} />
        <Rect x={14} y={4.5} width={5} height={2.6} rx={0.8} {...sp} />
        <Rect x={14} y={16.9} width={5} height={2.6} rx={0.8} {...sp} />
      </Svg>
    );
  }
);

/** Ab rollout wheel with twin grip handles (Core / Abs). */
export const CoreSplitIcon: SplitIconComponent = React.memo(
  ({ size = 24, color = '#FFFFFF', strokeWidth = 2 }) => {
    const sp = getStrokeProps(color, strokeWidth);
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={5.5} {...sp} />
        <Circle cx={12} cy={12} r={1.8} {...sp} />
        <Path d="M3 12H6.5M17.5 12H21" {...sp} />
        <Path d="M3 10.5V13.5M21 10.5V13.5" {...sp} />
      </Svg>
    );
  }
);

/** ECG telemetry pulse waveform (Cardio / Conditioning). */
export const CardioSplitIcon: SplitIconComponent = React.memo(
  ({ size = 24, color = '#FFFFFF', strokeWidth = 2 }) => {
    const sp = getStrokeProps(color, strokeWidth);
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M2.5 12H6.5L9 5.5L12.5 18.5L15.5 9.5L17.5 12H21.5" {...sp} />
      </Svg>
    );
  }
);
