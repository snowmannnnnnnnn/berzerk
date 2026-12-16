import React, { useMemo } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

const DOT_TILE = require('../../assets/dot-tile.png');

/**
 * Architectural technical dot-matrix canvas (Nova-1 / WipEout cockpit aesthetic).
 * On native, uses hardware-tiled 16pt PNG + tintColor (negligible memory/GPU vs full-screen SVG).
 * On web, keeps the memoized SVG pattern.
 */
export const AmbientBackdrop: React.FC = React.memo(() => {
  const { colors } = useTheme();
  const gridLine = colors.gridLine;

  const svgBackdrop = useMemo(() => {
    if (Platform.OS !== 'web') return null;
    return (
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
            <Circle cx="1.5" cy="1.5" r="1" fill={gridLine} />
          </Pattern>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#cockpitDotGrid)" />
      </Svg>
    );
  }, [gridLine]);

  if (Platform.OS !== 'web') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Image
          source={DOT_TILE}
          resizeMode="repeat"
          fadeDuration={0}
          style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', tintColor: gridLine }]}
        />
      </View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {svgBackdrop}
    </View>
  );
});
