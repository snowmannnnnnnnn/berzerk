import React from 'react';
import { StyleSheet, View, ViewStyle, TouchableOpacity, StyleProp } from 'react-native';
import { Shadows, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { GlassSurface } from './GlassSurface';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  elevated?: boolean;
  glow?: boolean;
  solid?: boolean;
  accentStripeColor?: string;
}

export const Card: React.FC<CardProps> = ({
  children,
  style,
  onPress,
  elevated,
  glow,
  solid = true,
  accentStripeColor,
}) => {
  const { isLight } = useTheme();
  const styles = useThemedStyles(createStyles);

  const flatStyle = StyleSheet.flatten(style) || {};
  const resolvedRadius =
    typeof flatStyle.borderRadius === 'number' ? flatStyle.borderRadius : 6;

  if (solid) {
    const solidStyle = [
      styles.solidCard,
      elevated && styles.solidElevated,
      glow && styles.glow,
      accentStripeColor
        ? {
            borderLeftWidth: 4,
            borderLeftColor: accentStripeColor,
          }
        : null,
      style,
    ];
    if (onPress) {
      return (
        <TouchableOpacity style={solidStyle} onPress={onPress} activeOpacity={0.82}>
          {children}
        </TouchableOpacity>
      );
    }
    return <View style={solidStyle}>{children}</View>;
  }

  const glassTint = isLight
    ? elevated
      ? 'rgba(247, 249, 250, 0.88)'
      : 'rgba(247, 249, 250, 0.78)'
    : elevated
    ? 'rgba(20, 25, 36, 0.88)'
    : 'rgba(14, 18, 27, 0.82)';

  const glassStyle = [
    styles.glassCard,
    elevated && styles.glassElevated,
    glow && styles.glow,
    style,
  ];

  const surface = (
    <GlassSurface
      borderRadius={resolvedRadius}
      blurIntensity={isLight ? 44 : 40}
      tintColor={glassTint}
      style={glassStyle}
    >
      {children}
    </GlassSurface>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.82}>
        {surface}
      </TouchableOpacity>
    );
  }

  return surface;
};

const createStyles = (Colors: ThemeColors, isLight: boolean) => ({
  glassCard: {
    borderRadius: 6,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden' as const,
  },
  glassElevated: {
    borderColor: Colors.borderLight,
  },
  solidCard: {
    backgroundColor: Colors.card,
    borderRadius: 6,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    ...(isLight ? {} : Shadows.card),
  },
  solidElevated: {
    backgroundColor: Colors.cardElevated,
    borderColor: Colors.borderLight,
  },
  glow: {
    borderColor: Colors.primary,
  },
});
