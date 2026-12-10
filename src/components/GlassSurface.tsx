import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { useTheme } from '../theme/ThemeContext';

let cachedLiquidGlassSupport: boolean | null = null;

export function canUseLiquidGlass(): boolean {
  if (Platform.OS !== 'ios') return false;
  if (cachedLiquidGlassSupport !== null) return cachedLiquidGlassSupport;

  try {
    if (!requireOptionalNativeModule('ExpoGlassEffect')) {
      cachedLiquidGlassSupport = false;
      return false;
    }
    const mod = require('expo-glass-effect') as typeof import('expo-glass-effect');
    const apiOk =
      typeof mod.isGlassEffectAPIAvailable === 'function'
        ? mod.isGlassEffectAPIAvailable()
        : true;
    cachedLiquidGlassSupport = Boolean(apiOk && mod.isLiquidGlassAvailable?.());
  } catch {
    cachedLiquidGlassSupport = false;
  }

  return cachedLiquidGlassSupport;
}

function canUseExpoBlur(): boolean {
  if (Platform.OS !== 'ios') return false;
  try {
    return Boolean(requireOptionalNativeModule('ExpoBlur'));
  } catch {
    return false;
  }
}

interface GlassErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface GlassErrorBoundaryState {
  hasError: boolean;
}

class GlassErrorBoundary extends React.Component<
  GlassErrorBoundaryProps,
  GlassErrorBoundaryState
> {
  state: GlassErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): GlassErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export interface GlassSurfaceProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  glassStyle?: 'regular' | 'clear';
  interactive?: boolean;
  tintColor?: string;
  blurIntensity?: number;
  borderRadius?: number;
}

export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  children,
  style,
  glassStyle = 'regular',
  interactive = false,
  tintColor,
  blurIntensity = 55,
  borderRadius,
}) => {
  const { colors, isLight } = useTheme();
  const radiusStyle: ViewStyle | undefined =
    borderRadius !== undefined ? { borderRadius } : undefined;

  const fallbackView = (
    <View
      style={[
        styles.base,
        {
          backgroundColor: tintColor || colors.glassFallbackBg,
          borderColor: colors.glassFallbackBorder,
        },
        radiusStyle,
        style,
      ]}
    >
      {children}
    </View>
  );

  if (canUseLiquidGlass()) {
    try {
      const { GlassView } = require('expo-glass-effect') as typeof import('expo-glass-effect');
      return (
        <GlassErrorBoundary fallback={fallbackView}>
          <GlassView
            glassEffectStyle={glassStyle}
            isInteractive={interactive}
            {...(tintColor ? { tintColor } : {})}
            colorScheme={isLight ? 'light' : 'dark'}
            style={[radiusStyle, style]}
          >
            {children}
          </GlassView>
        </GlassErrorBoundary>
      );
    } catch {
      // Fall through cleanly to BlurView / View fallback
    }
  }

  if (canUseExpoBlur()) {
    try {
      const { BlurView } = require('expo-blur') as typeof import('expo-blur');
      return (
        <GlassErrorBoundary fallback={fallbackView}>
          <BlurView
            intensity={blurIntensity}
            tint={isLight ? 'systemChromeMaterialLight' : 'systemChromeMaterialDark'}
            style={[
              styles.base,
              {
                backgroundColor: isLight
                  ? 'rgba(255, 255, 255, 0.58)'
                  : 'rgba(20, 22, 28, 0.55)',
                borderColor: colors.glassFallbackBorder,
              },
              radiusStyle,
              style,
            ]}
          >
            {tintColor ? (
              <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { backgroundColor: tintColor }]}
              />
            ) : null}
            {children}
          </BlurView>
        </GlassErrorBoundary>
      );
    } catch {
      // Fall through cleanly to View fallback
    }
  }

  return fallbackView;
};

export const GlassGroup: React.FC<{
  children: React.ReactNode;
  spacing?: number;
  style?: StyleProp<ViewStyle>;
}> = ({ children, spacing = 8, style }) => {
  const fallbackView = <View style={style}>{children}</View>;

  if (canUseLiquidGlass()) {
    try {
      const { GlassContainer } = require('expo-glass-effect') as typeof import('expo-glass-effect');
      return (
        <GlassErrorBoundary fallback={fallbackView}>
          <GlassContainer spacing={spacing} style={style}>
            {children}
          </GlassContainer>
        </GlassErrorBoundary>
      );
    } catch {
      // Fallback to plain View
    }
  }

  return fallbackView;
};

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
    borderWidth: 1,
  },
});
