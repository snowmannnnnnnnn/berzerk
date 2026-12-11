import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

/**
 * Architectural technical dot-matrix canvas (Nova-1 / WipEout cockpit aesthetic).
 * Memoized by gridLine color so parent re-renders never re-rasterize the SVG pattern.
 */
export const AmbientBackdrop: React.FC = React.memo(() => {
  const { colors } = useTheme();
  const gridLine = colors.gridLine;

  const svgBackdrop = useMemo(
    () => (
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
    ),
    [gridLine]
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" renderToHardwareTextureAndroid>
      {svgBackdrop}
    </View>
  );
});
