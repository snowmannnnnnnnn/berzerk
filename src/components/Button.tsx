import React from 'react';
import { TouchableOpacity, Text, ViewStyle, TextStyle, ActivityIndicator } from 'react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'gold';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  style,
  textStyle,
}) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <TouchableOpacity
      style={[
        styles.button,
        styles[variant],
        styles[`size_${size}`],
        disabled && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.82}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' ? Colors.text : Colors.buttonText} />
      ) : (
        <>
          {icon ? <>{icon}</> : null}
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit={size === 'sm'}
            minimumFontScale={0.85}
            style={[
              styles.text,
              styles[`text_${variant}`],
              styles[`textSize_${size}`],
              icon ? { marginLeft: 7 } : null,
              textStyle,
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const createStyles = (Colors: ThemeColors) => ({
  button: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: 4,
  },
  primary: {
    backgroundColor: Colors.buttonBg,
  },
  secondary: {
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  danger: {
    backgroundColor: Colors.danger,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  gold: {
    backgroundColor: Colors.gold,
  },
  disabled: {
    opacity: 0.45,
  },
  size_sm: {
    minHeight: 36,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  size_md: {
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  size_lg: {
    minHeight: 50,
    paddingVertical: 14,
    paddingHorizontal: 22,
  },
  text: {
    fontFamily: FontFamily.displayBold,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    flexShrink: 1,
  },
  text_primary: {
    color: Colors.buttonText,
  },
  text_secondary: {
    color: Colors.text,
  },
  text_danger: {
    color: Colors.dangerText,
  },
  text_ghost: {
    color: Colors.textSecondary,
  },
  text_gold: {
    color: '#0A0D13',
  },
  textSize_sm: {
    fontSize: 12,
  },
  textSize_md: {
    fontSize: 14,
  },
  textSize_lg: {
    fontSize: 15,
  },
});
