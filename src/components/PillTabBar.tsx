import React, { useEffect, useRef, useState } from 'react';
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
import { Home, Calendar, Dumbbell, TrendingUp } from 'lucide-react-native';
import { Colors, Shadows } from '../theme/colors';

const TAB_CONFIG: Record<string, { label: string; Icon: typeof Home }> = {
  Home: { label: 'Home', Icon: Home },
  Calendar: { label: 'Calendar', Icon: Calendar },
  WorkoutsLibrary: { label: 'Workouts', Icon: Dumbbell },
  Metrics: { label: 'Progress', Icon: TrendingUp },
};

export const PillTabBar: React.FC<BottomTabBarProps> = ({ state, navigation }) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [trackWidth, setTrackWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;

  const count = Math.max(1, state.routes.length);
  const slotWidth = trackWidth > 0 ? trackWidth / count : 0;

  useEffect(() => {
    if (slotWidth <= 0) return;
    Animated.spring(translateX, {
      toValue: state.index * slotWidth,
      useNativeDriver: true,
      damping: 20,
      stiffness: 220,
      mass: 0.8,
    }).start();
  }, [state.index, slotWidth, translateX]);

  const pillWidth = Math.min(windowWidth - 32, 356);

  return (
    <View
      style={[styles.wrapper, { bottom: Math.max(14, insets.bottom + 4) }]}
      pointerEvents="box-none"
    >
      <View style={[styles.pill, { width: pillWidth }]}>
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
            const isFocused = state.index === index;
            const cfg = TAB_CONFIG[route.name] || { label: route.name, Icon: Home };
            const IconComp = cfg.Icon;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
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
                  color={isFocused ? Colors.buttonText : Colors.textSecondary}
                  strokeWidth={isFocused ? 2.4 : 2}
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
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    backgroundColor: Colors.cardElevated,
    borderRadius: 32,
    padding: 6,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    ...Shadows.card,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  activeSlider: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 26,
    backgroundColor: Colors.primary,
  },
  tabBtn: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    zIndex: 1,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  tabLabelActive: {
    fontWeight: '800',
    color: Colors.buttonText,
  },
});
