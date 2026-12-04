import React from 'react';
import { View, StyleSheet, ViewStyle, TouchableOpacity } from 'react-native';
import { Colors, Shadows } from '../theme/colors';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  elevated?: boolean;
  glow?: boolean;
}

export const Card: React.FC<CardProps> = ({ children, style, onPress, elevated, glow }) => {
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

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    ...Shadows.card,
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
