import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { Home, Calendar, Dumbbell, TrendingUp } from 'lucide-react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';

const TAB_CONFIG: Record<string, { label: string; Icon: typeof Home }> = {
  Home: { label: 'HOME', Icon: Home },
  Calendar: { label: 'CAL', Icon: Calendar },
  WorkoutsLibrary: { label: 'LOGS', Icon: Dumbbell },
  Metrics: { label: 'DATA', Icon: TrendingUp },
};

export const PillTabBar: React.FC<BottomTabBarProps> = ({ state, navigation }) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [trackWidth, setTrackWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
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
      damping: 32,
      stiffness: 380,
      mass: 0.7,
      overshootClamping: true,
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
            setTimeout(() => {
              if (pendingTargetRef.current !== null) {
                pendingTargetRef.current = null;
                setScrubIndex(null);
              }
            }, 180);
          }

          if (slotWidth > 0) {
            Animated.spring(translateX, {
              toValue: settleIdx * slotWidth,
              useNativeDriver: true,
              damping: 32,
              stiffness: 380,
              mass: 0.7,
              overshootClamping: true,
            }).start();
          }
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slotWidth, count, state.index, state.routes]
  );

  const railWidth = Math.min(windowWidth - 28, 372);
  const visualIndex = scrubIndex ?? state.index;

  return (
    <View
      style={[styles.wrapper, { bottom: Math.max(12, insets.bottom + 4) }]}
      pointerEvents="box-none"
    >
      <View style={[styles.rail, { width: railWidth }]}>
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
                    transform: [{ translateX }],
                  },
                ]}
              />
            ) : null}

            {state.routes.map((route, index) => {
              const isFocused = visualIndex === index;
              const cfg = TAB_CONFIG[route.name] || { label: route.name.toUpperCase(), Icon: Home };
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
                    size={17}
                    color={isFocused ? Colors.buttonText : Colors.navUnselectedIcon}
                    strokeWidth={isFocused ? 2.4 : 2.0}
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
      </View>
    </View>
  );
};

const createStyles = (Colors: ThemeColors) => ({
  wrapper: {
    position: 'absolute' as const,
    left: 0,
    right: 0,
    alignItems: 'center' as const,
  },
  rail: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 8,
  },
  track: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    position: 'relative' as const,
    borderRadius: 4,
    overflow: 'hidden' as const,
  },
  activeSlider: {
    position: 'absolute' as const,
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 4,
    backgroundColor: Colors.buttonBg,
  },
  tabBtn: {
    flex: 1,
    height: 46,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 3,
    zIndex: 1,
  },
  tabLabel: {
    fontFamily: FontFamily.monoBold,
    fontSize: 9,
    letterSpacing: 1.0,
    color: Colors.navUnselectedLabel,
  },
  tabLabelActive: {
    color: Colors.buttonText,
  },
});
