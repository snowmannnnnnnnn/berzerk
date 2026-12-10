import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

export const AmbientBackdrop: React.FC = () => {
  const { colors } = useTheme();
  const op = colors.ambientOpacity;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="glowPrimaryTop" cx="84%" cy="10%" rx="55%" ry="38%">
            <Stop offset="0%" stopColor={colors.primary} stopOpacity={String(op)} />
            <Stop offset="100%" stopColor={colors.primary} stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="glowAccentMid" cx="14%" cy="46%" rx="52%" ry="36%">
            <Stop offset="0%" stopColor={colors.accent} stopOpacity={String(op * 0.78)} />
            <Stop offset="100%" stopColor={colors.accent} stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="glowPeachBottom" cx="32%" cy="92%" rx="52%" ry="32%">
            <Stop offset="0%" stopColor={colors.peach} stopOpacity={String(op * 0.85)} />
            <Stop offset="100%" stopColor={colors.peach} stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="glowPrimaryBottom" cx="72%" cy="94%" rx="48%" ry="30%">
            <Stop offset="0%" stopColor={colors.primary} stopOpacity={String(op * 0.9)} />
            <Stop offset="100%" stopColor={colors.primary} stopOpacity="0" />
          </RadialGradient>
        </Defs>

        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glowPrimaryTop)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glowAccentMid)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glowPeachBottom)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glowPrimaryBottom)" />
      </Svg>
    </View>
  );
};
