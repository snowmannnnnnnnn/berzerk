import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useThemedStyles } from '../theme/ThemeContext';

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
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {rightAction ? (
        <TouchableOpacity
          onPress={rightAction.onPress}
          activeOpacity={0.8}
          style={styles.rightBtn}
        >
          {rightAction.icon}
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
    paddingHorizontal: 18,
    paddingBottom: 12,
    gap: 12,
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    fontFamily: FontFamily.displayExtraBold,
    fontSize: 22,
    color: Colors.text,
    letterSpacing: 1.0,
    textTransform: 'uppercase' as const,
  },
  subtitle: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
    letterSpacing: 0.7,
    textTransform: 'uppercase' as const,
  },
  rightBtn: {
    width: 38,
    height: 38,
    borderRadius: 6,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
