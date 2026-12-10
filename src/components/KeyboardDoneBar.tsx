import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  KeyboardEvent,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { ChevronDown } from 'lucide-react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { getNestedRadius } from '../theme/radius';
import { GlassSurface } from './GlassSurface';

export const KEYBOARD_DONE_ID = 'berzerk-numeric-done';

export function useKeyboardHeight(): number {
  const { height: windowHeight } = useWindowDimensions();
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const handleFrame = (e: KeyboardEvent) => {
      if (e?.endCoordinates) {
        if (Platform.OS === 'ios') {
          const h = Math.max(0, windowHeight - e.endCoordinates.screenY);
          setKeyboardHeight(h > 40 ? h : 0);
        } else {
          const h = Math.max(0, e.endCoordinates.height || 0);
          setKeyboardHeight(h > 40 ? h : 0);
        }
      }
    };

    const handleHide = () => setKeyboardHeight(0);

    const subs =
      Platform.OS === 'ios'
        ? [
            Keyboard.addListener('keyboardWillChangeFrame', handleFrame),
            Keyboard.addListener('keyboardWillShow', handleFrame),
            Keyboard.addListener('keyboardWillHide', handleHide),
          ]
        : [
            Keyboard.addListener('keyboardDidShow', handleFrame),
            Keyboard.addListener('keyboardDidHide', handleHide),
          ];

    return () => {
      subs.forEach((s) => s.remove());
    };
  }, [windowHeight]);

  return keyboardHeight;
}

interface KeyboardDoneBarProps {
  nativeID?: string;
  label?: string;
  inModal?: boolean;
}

const KeyboardDonePillInner: React.FC = () => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { height: windowHeight } = useWindowDimensions();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const animateTo = (nextH: number, duration?: number) => {
      const dur = duration && duration > 0 ? duration : 220;
      setKeyboardHeight(nextH);
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: nextH > 0 ? -nextH : 0,
          duration: dur,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: nextH > 0 ? 1 : 0,
          duration: Math.min(180, dur),
          useNativeDriver: true,
        }),
      ]).start();
    };

    const handleFrame = (e: KeyboardEvent) => {
      if (!e?.endCoordinates) return;
      const rawH =
        Platform.OS === 'ios'
          ? Math.max(0, windowHeight - e.endCoordinates.screenY)
          : Math.max(0, e.endCoordinates.height || 0);
      animateTo(rawH > 40 ? rawH : 0, e.duration);
    };

    const handleHide = (e?: KeyboardEvent) => {
      animateTo(0, e?.duration);
    };

    const subs =
      Platform.OS === 'ios'
        ? [
            Keyboard.addListener('keyboardWillChangeFrame', handleFrame),
            Keyboard.addListener('keyboardWillShow', handleFrame),
            Keyboard.addListener('keyboardWillHide', handleHide),
          ]
        : [
            Keyboard.addListener('keyboardDidShow', handleFrame),
            Keyboard.addListener('keyboardDidHide', handleHide),
          ];

    return () => {
      subs.forEach((s) => s.remove());
    };
  }, [windowHeight, translateY, opacity]);

  const isVisible = keyboardHeight > 0;
  const innerRadius = getNestedRadius(22, 1, 5, 16);

  return (
    <Animated.View
      pointerEvents={isVisible ? 'box-none' : 'none'}
      style={[
        styles.overlay,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <GlassSurface interactive borderRadius={22} blurIntensity={65} style={styles.pillGlass}>
        <TouchableOpacity
          style={[styles.doneBtn, { borderRadius: innerRadius }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            Keyboard.dismiss();
          }}
          activeOpacity={0.82}
          accessibilityRole="button"
          accessibilityLabel="Dismiss keyboard"
        >
          <ChevronDown size={14} color={Colors.buttonText} strokeWidth={2.8} />
          <Text style={styles.doneText}>Done</Text>
        </TouchableOpacity>
      </GlassSurface>
    </Animated.View>
  );
};

const FocusedKeyboardDoneBar: React.FC = () => {
  const isFocused = useIsFocused();
  if (!isFocused) return null;
  return <KeyboardDonePillInner />;
};

export const KeyboardDoneBar: React.FC<KeyboardDoneBarProps> = ({ inModal = false }) => {
  if (Platform.OS === 'web') return null;
  return inModal ? <KeyboardDonePillInner /> : <FocusedKeyboardDoneBar />;
};

const createStyles = (Colors: ThemeColors) => ({
  overlay: {
    position: 'absolute' as const,
    left: 0,
    right: 0,
    bottom: 10,
    paddingHorizontal: 16,
    alignItems: 'flex-end' as const,
    zIndex: 999,
  },
  pillGlass: {
    padding: 5,
  },
  doneBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    backgroundColor: Colors.primary,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  doneText: {
    fontSize: 13,
    fontWeight: '900' as const,
    color: Colors.buttonText,
  },
});
