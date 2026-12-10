import React from 'react';
import { View, Text, ViewStyle } from 'react-native';
import { ThemeColors } from '../theme/colors';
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
    W: { label: 'WARMUP', color: Colors.warmupBadge, bg: 'rgba(255, 159, 10, 0.15)' },
    N: { label: 'NORMAL', color: Colors.normalBadge, bg: 'rgba(10, 132, 255, 0.15)' },
    D: { label: 'DROP', color: Colors.dropBadge, bg: 'rgba(191, 90, 242, 0.15)' },
    F: { label: 'FAIL', color: Colors.failureBadge, bg: 'rgba(255, 69, 58, 0.16)' },
  };

  const config = configMap[type] || configMap.N;

  return (
    <View style={[styles.setTag, { backgroundColor: config.bg }, styles[`setTagSize_${size}`]]}>
      <Text style={[styles.setTagText, { color: config.color }]}>{type}</Text>
    </View>
  );
};

const createStyles = (Colors: ThemeColors) => ({
  badge: {
    borderRadius: 6,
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
    backgroundColor: 'rgba(255, 214, 10, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 214, 10, 0.4)',
  },
  success: {
    backgroundColor: 'rgba(48, 209, 88, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(48, 209, 88, 0.35)',
  },
  warning: {
    backgroundColor: 'rgba(255, 159, 10, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 159, 10, 0.35)',
  },
  info: {
    backgroundColor: 'rgba(10, 132, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(10, 132, 255, 0.35)',
  },
  size_sm: {
    paddingVertical: 2,
    paddingHorizontal: 8,
  },
  size_md: {
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  text: {
    fontWeight: '700' as const,
    letterSpacing: 0.2,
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
    fontSize: 11,
  },
  textSize_md: {
    fontSize: 13,
  },
  setTag: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  setTagSize_sm: {
    width: 22,
    height: 22,
  },
  setTagSize_md: {
    width: 28,
    height: 28,
  },
  setTagText: {
    fontSize: 12,
    fontWeight: '800' as const,
  },
});
