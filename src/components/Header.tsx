import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors } from '../theme/colors';
import { useThemedStyles } from '../theme/ThemeContext';
import { GlassSurface } from './GlassSurface';

interface HeaderProps {
  title: string;
  subtitle?: string;
  safeTop?: boolean;
  rightAction?: {
    icon: React.ReactNode;
    onPress: () => void;
  };
}

export const Header: React.FC<HeaderProps> = ({ title, subtitle, safeTop = true, rightAction }) => {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const topPad = safeTop ? Math.max(16, insets.top + 8) : 6;

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <View style={styles.titleContainer}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {rightAction ? (
        <TouchableOpacity onPress={rightAction.onPress} activeOpacity={0.8}>
          <GlassSurface interactive borderRadius={13} blurIntensity={50} style={styles.rightGlass}>
            {rightAction.icon}
          </GlassSurface>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const createStyles = (Colors: ThemeColors) => ({
  container: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 20,
    paddingBottom: 14,
    gap: 12,
    backgroundColor: 'transparent',
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: '900' as const,
    color: Colors.text,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 3,
    fontWeight: '500' as const,
  },
  rightGlass: {
    width: 38,
    height: 38,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
