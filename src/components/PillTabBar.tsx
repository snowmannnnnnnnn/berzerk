import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { Home, Calendar, Dumbbell, TrendingUp } from 'lucide-react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { getNestedRadius } from '../theme/radius';
import { GlassSurface } from './GlassSurface';

const TAB_CONFIG: Record<string, { label: string; Icon: typeof Home }> = {
  Home: { label: 'Home', Icon: Home },
  Calendar: { label: 'Calendar', Icon: Calendar },
  WorkoutsLibrary: { label: 'Workouts', Icon: Dumbbell },
  Metrics: { label: 'Progress', Icon: TrendingUp },
};

export const PillTabBar: React.FC<BottomTabBarProps> = ({ state, navigation }) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [trackWidth, setTrackWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const sliderScale = useRef(new Animated.Value(1)).current;
  const isScrubbingRef = useRef(false);
  const lastScrubIdxRef = useRef<number | null>(null);
  const pendingTargetRef = useRef<number | null>(null);
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);

  const count = Math.max(1, state.routes.length);
  const slotWidth = trackWidth > 0 ? trackWidth / count : 0;

  useEffect(() => {
    if (pendingTargetRef.current !== null && state.index === pendingTargetRef.current) {
      pendingTargetRef.current = null;
      setScrubIndex(null);
    }
  }, [state.index]);

  useEffect(() => {
    if (slotWidth <= 0 || isScrubbingRef.current || pendingTargetRef.current !== null) return;
    Animated.spring(translateX, {
      toValue: state.index * slotWidth,
      useNativeDriver: true,
      damping: 20,
      stiffness: 220,
      mass: 0.8,
    }).start();
  }, [state.index, slotWidth, translateX]);

  const updateFromTouchX = (x: number, isStart: boolean) => {
    if (slotWidth <= 0) return;
    const clampedLeft = Math.max(0, Math.min((count - 1) * slotWidth, x - slotWidth / 2));
    translateX.setValue(clampedLeft);

    const idx = Math.max(0, Math.min(count - 1, Math.floor(x / slotWidth)));
    if (idx !== lastScrubIdxRef.current) {
      lastScrubIdxRef.current = idx;
      setScrubIndex(idx);
      if (!isStart || idx !== state.index) {
        Haptics.selectionAsync().catch(() => {});
      }
    }
  };

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .activeOffsetX([-6, 6])
        .failOffsetY([-18, 18])
        .onStart((e) => {
          isScrubbingRef.current = true;
          pendingTargetRef.current = null;
          lastScrubIdxRef.current = state.index;
          translateX.stopAnimation();
          Animated.spring(sliderScale, {
            toValue: 1.06,
            useNativeDriver: true,
            damping: 16,
            stiffness: 260,
          }).start();
          updateFromTouchX(e.x, true);
        })
        .onUpdate((e) => {
          updateFromTouchX(e.x, false);
        })
        .onEnd(() => {
          const releaseIdx = lastScrubIdxRef.current ?? state.index;
          const targetRoute = state.routes[releaseIdx];
          if (targetRoute && releaseIdx !== state.index) {
            const event = navigation.emit({
              type: 'tabPress',
              target: targetRoute.key,
              canPreventDefault: true,
            });
            if (!event.defaultPrevented) {
              pendingTargetRef.current = releaseIdx;
              setScrubIndex(releaseIdx);
              navigation.navigate(targetRoute.name);
            }
          }
        })
        .onFinalize((_, success) => {
          const settleIdx =
            success && pendingTargetRef.current !== null
              ? pendingTargetRef.current
              : success
              ? (lastScrubIdxRef.current ?? state.index)
              : state.index;

          isScrubbingRef.current = false;
          lastScrubIdxRef.current = null;

          if (!success || settleIdx === state.index) {
            pendingTargetRef.current = null;
            setScrubIndex(null);
          } else {
            // Safety cleanup in case navigation didn't change index
            setTimeout(() => {
              if (pendingTargetRef.current !== null) {
                pendingTargetRef.current = null;
                setScrubIndex(null);
              }
            }, 180);
          }

          if (slotWidth > 0) {
            Animated.parallel([
              Animated.spring(translateX, {
                toValue: settleIdx * slotWidth,
                useNativeDriver: true,
                damping: 20,
                stiffness: 240,
                mass: 0.8,
              }),
              Animated.spring(sliderScale, {
                toValue: 1,
                useNativeDriver: true,
                damping: 18,
                stiffness: 240,
              }),
            ]).start();
          }
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slotWidth, count, state.index, state.routes]
  );

  const pillWidth = Math.min(windowWidth - 32, 356);
  const sliderRadius = getNestedRadius(32, 1, 6, 25);
  const visualIndex = scrubIndex ?? state.index;

  return (
    <View
      style={[styles.wrapper, { bottom: Math.max(14, insets.bottom + 4) }]}
      pointerEvents="box-none"
    >
      <GlassSurface
        interactive
        borderRadius={32}
        blurIntensity={68}
        tintColor={Colors.navGlassTint}
        style={[styles.pill, { width: pillWidth }]}
      >
        <GestureDetector gesture={panGesture}>
          <View
            style={styles.track}
            onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
          >
            {slotWidth > 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.activeSlider,
                  {
                    width: slotWidth,
                    borderRadius: sliderRadius,
                    transform: [{ translateX }, { scale: sliderScale }],
                  },
                ]}
              />
            ) : null}

            {state.routes.map((route, index) => {
              const isFocused = visualIndex === index;
              const cfg = TAB_CONFIG[route.name] || { label: route.name, Icon: Home };
              const IconComp = cfg.Icon;

              const onPress = () => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (state.index !== index && !event.defaultPrevented) {
                  Haptics.selectionAsync().catch(() => {});
                  navigation.navigate(route.name);
                }
              };

              return (
                <TouchableOpacity
                  key={route.key}
                  accessibilityRole="button"
                  accessibilityState={isFocused ? { selected: true } : {}}
                  accessibilityLabel={cfg.label}
                  onPress={onPress}
                  activeOpacity={0.85}
                  style={styles.tabBtn}
                >
                  <IconComp
                    size={19}
                    color={isFocused ? Colors.buttonText : Colors.navUnselectedIcon}
                    strokeWidth={isFocused ? 2.4 : 2.1}
                  />
                  <Text
                    style={[styles.tabLabel, isFocused && styles.tabLabelActive]}
                    numberOfLines={1}
                  >
                    {cfg.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </GestureDetector>
      </GlassSurface>
    </View>
  );
};

const createStyles = (Colors: ThemeColors, isLight: boolean) => ({
  wrapper: {
    position: 'absolute' as const,
    left: 0,
    right: 0,
    alignItems: 'center' as const,
  },
  pill: {
    padding: 6,
  },
  track: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    position: 'relative' as const,
  },
  activeSlider: {
    position: 'absolute' as const,
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: Colors.primary,
  },
  tabBtn: {
    flex: 1,
    height: 48,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 2,
    zIndex: 1,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: Colors.navUnselectedLabel,
    textShadowColor: isLight ? 'transparent' : 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  tabLabelActive: {
    fontWeight: '800' as const,
    color: Colors.buttonText,
    textShadowColor: 'transparent',
  },
});
