import React from 'react';
import { View, ViewStyle, TouchableOpacity } from 'react-native';
import { Shadows, ThemeColors } from '../theme/colors';
import { useThemedStyles } from '../theme/ThemeContext';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  elevated?: boolean;
  glow?: boolean;
}

export const Card: React.FC<CardProps> = ({ children, style, onPress, elevated, glow }) => {
  const styles = useThemedStyles(createStyles);
  const containerStyle = [
    styles.card,
    elevated && styles.elevated,
    glow && styles.glow,
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity style={containerStyle} onPress={onPress} activeOpacity={0.75}>
        {children}
      </TouchableOpacity>
    );
  }

  return <View style={containerStyle}>{children}</View>;
};

const createStyles = (Colors: ThemeColors, isLight: boolean) => ({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    ...(isLight
      ? {
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 6,
          elevation: 2,
        }
      : Shadows.card),
  },
  elevated: {
    backgroundColor: Colors.cardElevated,
    borderColor: Colors.borderLight,
  },
  glow: {
    borderColor: Colors.primary,
    ...Shadows.glow,
  },
});
