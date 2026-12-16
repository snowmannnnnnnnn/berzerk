import React, { useRef } from 'react';
import { Keyboard, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import * as Haptics from 'expo-haptics';
import { Trash2 } from 'lucide-react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';

interface SwipeableSetRowProps {
  canDelete: boolean;
  onDelete: () => void;
  children: React.ReactNode;
}

export const SwipeableSetRow: React.FC<SwipeableSetRowProps> = ({
  canDelete,
  onDelete,
  children,
}) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const swipeRef = useRef<SwipeableMethods>(null);

  if (!canDelete) {
    return <View>{children}</View>;
  }

  const handleConfirmDelete = () => {
    Keyboard.dismiss();
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    swipeRef.current?.close();
    onDelete();
  };

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      enabled={canDelete}
      friction={2}
      overshootRight={false}
      dragOffsetFromRight={-16}
      rightThreshold={44}
      onSwipeableWillOpen={() => {
        Keyboard.dismiss();
      }}
      renderRightActions={() => (
        <View style={styles.rightActionWrap}>
          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={handleConfirmDelete}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Delete set"
          >
            <Trash2 size={15} color={Colors.dangerText} />
            <Text style={styles.deleteText}>Delete</Text>
          </TouchableOpacity>
        </View>
      )}
    >
      {children}
    </ReanimatedSwipeable>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
  rightActionWrap: {
    justifyContent: 'center',
    paddingLeft: 10,
  },
  deleteBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 4,
    backgroundColor: Colors.danger,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  deleteText: {
    fontFamily: FontFamily.displayBold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: Colors.dangerText,
  },
});
