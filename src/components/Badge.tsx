import React from 'react';
import { View, Text, ViewStyle } from 'react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { SetType } from '../types';

interface BadgeProps {
  label: string;
  variant?: 'primary' | 'secondary' | 'gold' | 'success' | 'warning' | 'info';
  size?: 'sm' | 'md';
  style?: ViewStyle;
}

export const Badge: React.FC<BadgeProps> = ({ label, variant = 'secondary', size = 'sm', style }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.badge, styles[variant], styles[`size_${size}`], style]}>
      <Text style={[styles.text, styles[`text_${variant}`], styles[`textSize_${size}`]]}>{label}</Text>
    </View>
  );
};

export const SetTypeBadge: React.FC<{ type: SetType; size?: 'sm' | 'md' }> = ({ type, size = 'sm' }) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const configMap: Record<SetType, { label: string; color: string; bg: string }> = {
    W: { label: 'WARMUP', color: Colors.warmupBadge, bg: 'rgba(255, 149, 0, 0.16)' },
    N: { label: 'NORMAL', color: Colors.normalBadge, bg: Colors.primarySoft },
    D: { label: 'DROP', color: Colors.dropBadge, bg: 'rgba(157, 107, 255, 0.16)' },
    F: { label: 'FAIL', color: Colors.failureBadge, bg: 'rgba(255, 46, 67, 0.16)' },
  };

  const config = configMap[type] || configMap.N;

  return (
    <View style={[styles.setTag, { backgroundColor: config.bg, borderColor: config.color }, styles[`setTagSize_${size}`]]}>
      <Text style={[styles.setTagText, { color: config.color }]}>{type}</Text>
    </View>
  );
};

const createStyles = (Colors: ThemeColors) => ({
  badge: {
    borderRadius: 3,
    alignSelf: 'flex-start' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  primary: {
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
  },
  secondary: {
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  gold: {
    backgroundColor: Colors.goldGlow,
    borderWidth: 1,
    borderColor: Colors.gold,
  },
  success: {
    backgroundColor: Colors.successGlow,
    borderWidth: 1,
    borderColor: Colors.success,
  },
  warning: {
    backgroundColor: 'rgba(255, 149, 0, 0.16)',
    borderWidth: 1,
    borderColor: Colors.warning,
  },
  info: {
    backgroundColor: Colors.accentSoft,
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  size_sm: {
    paddingVertical: 2,
    paddingHorizontal: 7,
  },
  size_md: {
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  text: {
    fontFamily: FontFamily.monoBold,
    letterSpacing: 0.7,
    textTransform: 'uppercase' as const,
  },
  text_primary: {
    color: Colors.primary,
  },
  text_secondary: {
    color: Colors.textSecondary,
  },
  text_gold: {
    color: Colors.gold,
  },
  text_success: {
    color: Colors.success,
  },
  text_warning: {
    color: Colors.warning,
  },
  text_info: {
    color: Colors.info,
  },
  textSize_sm: {
    fontSize: 10,
  },
  textSize_md: {
    fontSize: 11,
  },
  setTag: {
    width: 22,
    height: 22,
    borderRadius: 3,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  setTagSize_sm: {
    width: 22,
    height: 22,
  },
  setTagSize_md: {
    width: 26,
    height: 26,
  },
  setTagText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
  },
});
