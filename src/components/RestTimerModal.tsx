import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { Timer, X, Plus, Minus, Play, Square } from 'lucide-react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { getNestedRadius } from '../theme/radius';
import { GlassSurface } from './GlassSurface';
import { formatCountdown, formatRestShort } from '../utils/restRules';

interface RestTimerModalProps {
  visible: boolean;
  onClose: () => void;
  remaining: number | null;
  total: number;
  exerciseName?: string;
  defaultSeconds: number;
  onStart: (seconds: number) => void;
  onAdjust: (delta: number) => void;
  onStop: () => void;
}

export const RestTimerModal: React.FC<RestTimerModalProps> = ({
  visible,
  onClose,
  remaining,
  total,
  exerciseName,
  defaultSeconds,
  onStart,
  onAdjust,
  onStop,
}) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const isRunning = remaining !== null && remaining > 0;
  const isDone = remaining === 0;
  const displaySec = remaining !== null ? remaining : defaultSeconds;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <GlassSurface borderRadius={22} blurIntensity={65} style={styles.container}>
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Timer size={20} color={Colors.primary} />
              <Text style={styles.headerTitle}>REST TIMER</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {exerciseName ? <Text style={styles.exLabel}>{exerciseName}</Text> : null}

          <View style={styles.timerCircleContainer}>
            <View style={[styles.timerCircle, isDone && styles.timerCircleDone]}>
              <Text style={styles.timeText}>{formatCountdown(displaySec)}</Text>
              <Text style={styles.timeSubtext}>
                {isDone ? 'REST OVER! TIME TO LIFT' : isRunning ? 'RECOVERY IN PROGRESS' : 'READY TO START'}
              </Text>
            </View>
          </View>

          <View style={styles.adjustRow}>
            <TouchableOpacity
              style={[styles.adjustBtn, !isRunning && styles.disabledBtn]}
              disabled={!isRunning}
              onPress={() => onAdjust(-15)}
            >
              <Minus size={18} color={Colors.text} />
              <Text style={styles.adjustText}>-15s</Text>
            </TouchableOpacity>

            {isRunning || isDone ? (
              <TouchableOpacity style={[styles.playBtn, styles.stopBtn]} onPress={onStop}>
                <Square size={14} color={Colors.dangerText} fill={Colors.dangerText} />
                <Text style={styles.stopBtnText}>STOP</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.playBtn, styles.startBtn]}
                onPress={() => onStart(defaultSeconds)}
              >
                <Play size={14} color={Colors.buttonText} fill={Colors.buttonText} />
                <Text style={styles.startBtnText}>START</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.adjustBtn, !isRunning && styles.disabledBtn]}
              disabled={!isRunning}
              onPress={() => onAdjust(15)}
            >
              <Plus size={18} color={Colors.text} />
              <Text style={styles.adjustText}>+15s</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.presetRow}>
            {[60, 90, 120, 180, 240].map((preset) => (
              <TouchableOpacity
                key={preset}
                style={[styles.presetBtn, total === preset && isRunning && styles.presetBtnSelected]}
                onPress={() => onStart(preset)}
              >
                <Text style={[styles.presetText, total === preset && isRunning && styles.presetTextSelected]}>
                  {formatRestShort(preset)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </GlassSurface>
      </View>
    </Modal>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    maxWidth: 380,
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: 1,
  },
  closeBtn: {
    padding: 4,
  },
  exLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 8,
  },
  timerCircleContainer: {
    alignItems: 'center',
    marginVertical: 12,
  },
  timerCircle: {
    width: 196,
    height: 196,
    borderRadius: 98,
    borderWidth: 4,
    borderColor: Colors.primary,
    backgroundColor: Colors.cardElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerCircleDone: {
    borderColor: Colors.success,
  },
  timeText: {
    fontSize: 46,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: 1,
  },
  timeSubtext: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginTop: 4,
    letterSpacing: 0.5,
  },
  adjustRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
    gap: 10,
  },
  adjustBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: Colors.cardElevated,
    borderRadius: getNestedRadius(22, 1, 24, 11),
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  disabledBtn: {
    opacity: 0.4,
  },
  adjustText: {
    color: Colors.text,
    fontWeight: '700',
    fontSize: 13,
  },
  playBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: getNestedRadius(22, 1, 24, 11),
    alignItems: 'center',
  },
  startBtn: {
    backgroundColor: Colors.primary,
  },
  stopBtn: {
    backgroundColor: Colors.danger,
  },
  startBtnText: {
    color: Colors.buttonText,
    fontWeight: '800',
    fontSize: 14,
  },
  stopBtnText: {
    color: Colors.dangerText,
    fontWeight: '800',
    fontSize: 14,
  },
  presetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
    gap: 6,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 8,
    backgroundColor: Colors.cardElevated,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
  },
  presetBtnSelected: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
  },
  presetText: {
    color: Colors.textSecondary,
    fontWeight: '700',
    fontSize: 12,
  },
  presetTextSelected: {
    color: Colors.primary,
  },
});
