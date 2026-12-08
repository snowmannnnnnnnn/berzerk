import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

export const AmbientBackdrop: React.FC = () => {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="glowLimeTop" cx="84%" cy="10%" rx="55%" ry="38%">
            <Stop offset="0%" stopColor="#D7F36B" stopOpacity="0.13" />
            <Stop offset="100%" stopColor="#D7F36B" stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="glowLavenderMid" cx="14%" cy="46%" rx="52%" ry="36%">
            <Stop offset="0%" stopColor="#C5B8FF" stopOpacity="0.09" />
            <Stop offset="100%" stopColor="#C5B8FF" stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="glowPeachBottom" cx="32%" cy="92%" rx="52%" ry="32%">
            <Stop offset="0%" stopColor="#F8C3A4" stopOpacity="0.12" />
            <Stop offset="100%" stopColor="#F8C3A4" stopOpacity="0" />
          </RadialGradient>

          <RadialGradient id="glowLimeBottom" cx="72%" cy="94%" rx="48%" ry="30%">
            <Stop offset="0%" stopColor="#D7F36B" stopOpacity="0.12" />
            <Stop offset="100%" stopColor="#D7F36B" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glowLimeTop)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glowLavenderMid)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glowPeachBottom)" />
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glowLimeBottom)" />
      </Svg>
    </View>
  );
};
