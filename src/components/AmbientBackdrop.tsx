import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

/**
 * Architectural technical dot-matrix canvas (Nova-1 / WipEout cockpit aesthetic).
 * Replaces soft radial gradient blobs with a crisp 16px SVG dot grid.
 */
export const AmbientBackdrop: React.FC = () => {
  const { colors } = useTheme();

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern
            id="cockpitDotGrid"
            x="0"
            y="0"
            width="16"
            height="16"
            patternUnits="userSpaceOnUse"
          >
            <Circle cx="1.5" cy="1.5" r="1" fill={colors.gridLine} />
          </Pattern>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#cockpitDotGrid)" />
      </Svg>
    </View>
  );
};
