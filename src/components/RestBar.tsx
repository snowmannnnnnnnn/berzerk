import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Platform } from 'react-native';
import { Play, Timer, Minus, Plus, X, CheckCircle2, ChevronDown } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { getNestedRadius } from '../theme/radius';
import { GlassSurface } from './GlassSurface';
import { formatCountdown, formatRestShort } from '../utils/restRules';

interface RestBarProps {
  restSeconds: number;
  remaining: number | null;
  total: number;
  onStart: () => void;
  onAdjust: (delta: number) => void;
  onStop: () => void;
  onChangeDuration: (newSeconds: number) => void;
}

const DURATION_PRESETS = [30, 45, 60, 90, 120, 150, 180, 240, 300];

export const RestBar: React.FC<RestBarProps> = ({
  restSeconds,
  remaining,
  total,
  onStart,
  onAdjust,
  onStop,
  onChangeDuration,
}) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [pickerVisible, setPickerVisible] = useState(false);

  const isRunning = remaining !== null && remaining > 0;
  const isDone = remaining === 0;
  const progressPct =
    isRunning && total > 0 ? Math.min(100, Math.max(0, ((total - (remaining || 0)) / total) * 100)) : 0;

  const handleStartPress = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onStart();
  };

  return (
    <>
      {isDone ? (
        <TouchableOpacity style={[styles.bar, styles.barDone]} onPress={onStop} activeOpacity={0.8}>
          <View style={styles.leftRow}>
            <CheckCircle2 size={16} color={Colors.success} />
            <Text style={styles.doneText}>Rest over — time to lift!</Text>
          </View>
          <Text style={styles.dismissHint}>TAP TO RESET</Text>
        </TouchableOpacity>
      ) : isRunning ? (
        <GlassSurface
          borderRadius={11}
          tintColor={Colors.primarySoft}
          blurIntensity={55}
          style={[styles.bar, styles.barRunning]}
        >
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          <View style={styles.runningContent}>
            <View style={styles.leftRow}>
              <Timer size={16} color={Colors.primary} />
              <Text style={styles.runningText}>Resting</Text>
              <Text style={styles.countdownText}>{formatCountdown(remaining || 0)}</Text>
            </View>
            <View style={styles.controlsRow}>
              <TouchableOpacity style={styles.miniBtn} onPress={() => onAdjust(-15)}>
                <Text style={styles.miniBtnText}>-15s</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.miniBtn} onPress={() => onAdjust(15)}>
                <Text style={styles.miniBtnText}>+15s</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.stopBtn} onPress={onStop}>
                <X size={14} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>
        </GlassSurface>
      ) : (
        <View style={[styles.bar, styles.barIdle]}>
          <TouchableOpacity
            style={styles.startBtn}
            onPress={handleStartPress}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={`Start ${formatRestShort(restSeconds)} rest timer`}
          >
            <View style={styles.playBadge}>
              <Play size={11} color={Colors.buttonText} fill={Colors.buttonText} />
            </View>
            <Text style={styles.startBtnText}>Start Rest</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.durationPill}
            onPress={() => setPickerVisible(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Change rest duration"
          >
            <Timer size={13} color={Colors.textSecondary} />
            <Text style={styles.durationPillText}>{formatRestShort(restSeconds)}</Text>
            <ChevronDown size={13} color={Colors.textMuted} />
          </TouchableOpacity>
        </View>
      )}

      {/* Duration Picker Modal */}
      <Modal
        visible={pickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <GlassSurface borderRadius={20} blurIntensity={65} style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.leftRow}>
                <Timer size={18} color={Colors.primary} />
                <Text style={styles.modalTitle}>REST BETWEEN SETS</Text>
              </View>
              <TouchableOpacity onPress={() => setPickerVisible(false)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.currentBox}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => onChangeDuration(Math.max(15, restSeconds - 15))}
              >
                <Minus size={16} color={Colors.text} />
              </TouchableOpacity>
              <Text style={styles.currentDuration}>{formatRestShort(restSeconds)}</Text>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => onChangeDuration(restSeconds + 15)}
              >
                <Plus size={16} color={Colors.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.presetGrid}>
              {DURATION_PRESETS.map((sec) => {
                const selected = restSeconds === sec;
                return (
                  <TouchableOpacity
                    key={sec}
                    style={[styles.presetBtn, selected && styles.presetBtnSelected]}
                    onPress={() => {
                      onChangeDuration(sec);
                      setPickerVisible(false);
                    }}
                  >
                    <Text style={[styles.presetText, selected && styles.presetTextSelected]}>
                      {formatRestShort(sec)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.savedNote}>Saved to this routine automatically</Text>
          </GlassSurface>
        </View>
      </Modal>
    </>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.cardElevated,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  barIdle: {
    paddingVertical: 6,
    paddingHorizontal: 6,
    gap: 8,
  },
  startBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  playBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 1,
  },
  startBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0.2,
  },
  barRunning: {
    borderColor: Colors.primaryBorder,
    paddingVertical: 0,
    paddingHorizontal: 0,
    minHeight: 42,
  },
  barDone: {
    backgroundColor: Colors.successGlow,
    borderColor: Colors.success,
  },
  progressFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: Colors.primarySoft,
  },
  runningContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  startArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  idleText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.sky,
  },
  runningText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  countdownText: {
    fontSize: 14,
    fontWeight: '900',
    color: Colors.primary,
  },
  doneText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.success,
  },
  dismissHint: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.success,
  },
  durationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  durationPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniBtn: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  miniBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.text,
  },
  stopBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    padding: 20,
    gap: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: 0.7,
  },
  currentBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.cardElevated,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentDuration: {
    fontSize: 26,
    fontWeight: '900',
    color: Colors.primary,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  presetBtn: {
    width: '30%',
    paddingVertical: 10,
    borderRadius: getNestedRadius(20, 1, 20, 10),
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
  },
  presetBtnSelected: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
  },
  presetText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  presetTextSelected: {
    color: Colors.primary,
  },
  savedNote: {
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'center',
  },
});
