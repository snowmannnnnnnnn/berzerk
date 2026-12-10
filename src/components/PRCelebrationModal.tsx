import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { Trophy, Flame, Sparkles, Check } from 'lucide-react-native';
import { Shadows, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { BerzerkMark } from './BerzerkMark';

interface PRCelebrationModalProps {
  visible: boolean;
  onClose: () => void;
  exerciseName: string;
  prType: '1RM' | 'Weight' | 'Volume' | 'Reps';
  value: number;
  weight: number;
  reps: number;
}

export const PRCelebrationModal: React.FC<PRCelebrationModalProps> = ({
  visible,
  onClose,
  exerciseName,
  prType,
  value,
  weight,
  reps,
}) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Subtle Brand Stamp */}
          <View style={styles.brandStamp}>
            <BerzerkMark size={16} />
          </View>
          {/* Glowing Trophy Icon */}
          <View style={styles.trophyWrapper}>
            <Trophy size={48} color={Colors.gold} />
          </View>

          <Text style={styles.badgeLabel}>NEW PERSONAL RECORD</Text>
          <Text style={styles.exerciseTitle}>{exerciseName}</Text>

          {/* Record Details Box */}
          <View style={styles.recordBox}>
            <View style={styles.recordRow}>
              <Flame size={20} color={Colors.primary} />
              <Text style={styles.prTypeText}>
                {prType === '1RM' ? 'ESTIMATED 1-REP MAX' : prType === 'Weight' ? 'MAX WEIGHT LIFTED' : 'MAX VOLUME'}
              </Text>
            </View>

            <Text style={styles.prValue}>
              {value} <Text style={styles.unitText}>KG</Text>
            </Text>

            <Text style={styles.performedText}>
              Achieved on: {weight} kg × {reps} reps
            </Text>
          </View>

          {/* Dismiss Button */}
          <TouchableOpacity style={styles.continueBtn} onPress={onClose} activeOpacity={0.8}>
            <Text style={styles.continueText}>LET'S CRUSH IT</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  container: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.card,
    borderRadius: 6,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.gold,
    position: 'relative',
    ...Shadows.goldGlow,
  },
  brandStamp: {
    position: 'absolute',
    top: 14,
    right: 14,
    opacity: 0.85,
  },
  trophyWrapper: {
    width: 72,
    height: 72,
    borderRadius: 6,
    backgroundColor: Colors.goldGlow,
    borderWidth: 1.5,
    borderColor: Colors.gold,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  badgeLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: Colors.gold,
    letterSpacing: 2,
    marginBottom: 6,
  },
  exerciseTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
    marginBottom: 20,
  },
  recordBox: {
    width: '100%',
    backgroundColor: Colors.cardElevated,
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    marginBottom: 24,
  },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  prTypeText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 1,
  },
  prValue: {
    fontSize: 40,
    fontWeight: '900',
    color: Colors.gold,
    marginVertical: 4,
  },
  unitText: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  performedText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 4,
  },
  continueBtn: {
    width: '100%',
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  continueText: {
    color: Colors.buttonText,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1,
  },
});
