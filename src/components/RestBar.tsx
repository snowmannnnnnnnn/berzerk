import React, { useEffect, useState } from 'react';
import { AppState, View, Text, StyleSheet, TouchableOpacity, Modal, Platform } from 'react-native';
import { Play, Timer, Minus, Plus, X, CheckCircle2, ChevronDown } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { formatCountdown, formatRestShort } from '../utils/restRules';

interface RestBarProps {
  restSeconds: number;
  restEndsAt: number | null;
  total: number;
  onStart: () => void;
  onAdjust: (delta: number) => void;
  onStop: () => void;
  onChangeDuration: (newSeconds: number) => void;
}

const DURATION_PRESETS = [30, 45, 60, 90, 120, 150, 180, 240, 300];
const SEGMENTS = 20;

function computeRemaining(endsAt: number | null): number | null {
  if (endsAt === null) return null;
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
}

export const RestBar: React.FC<RestBarProps> = React.memo(({
  restSeconds,
  restEndsAt,
  total,
  onStart,
  onAdjust,
  onStop,
  onChangeDuration,
}) => {
  const { colors: Colors, paletteId } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(() => computeRemaining(restEndsAt));

  // Isolated 1Hz countdown ticker: only runs for this single active RestBar while app is foregrounded
  useEffect(() => {
    setRemaining(computeRemaining(restEndsAt));
    if (restEndsAt === null) return;

    let intervalId: ReturnType<typeof setInterval> | null = null;

    const tick = () => {
      const next = computeRemaining(restEndsAt);
      setRemaining(next);
      if (next === 0 && intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const startIfActive = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
      if (AppState.currentState !== 'active') return;
      const current = computeRemaining(restEndsAt);
      setRemaining(current);
      if (current !== null && current > 0) {
        intervalId = setInterval(tick, 1000);
      }
    };

    startIfActive();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        startIfActive();
      } else if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    });

    return () => {
      sub.remove();
      if (intervalId) clearInterval(intervalId);
    };
  }, [restEndsAt]);

  const isRunning = remaining !== null && remaining > 0;
  const isDone = remaining === 0;
  const remainingRatio =
    isRunning && total > 0 ? Math.min(1, Math.max(0, (remaining || 0) / total)) : 0;
  const filledSegments = isDone ? SEGMENTS : Math.round(remainingRatio * SEGMENTS);

  const primaryGaugeColor = paletteId === 'triax' ? Colors.hazard : Colors.primary;
  const finalAlertColor = paletteId === 'triax' ? Colors.primary : Colors.accent;

  const handleStartPress = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onStart();
  };

  return (
    <>
      {isDone ? (
        <TouchableOpacity style={[styles.gaugeBox, styles.gaugeDone]} onPress={onStop} activeOpacity={0.82}>
          <View style={styles.gaugeTopRow}>
            <View style={styles.leftRow}>
              <CheckCircle2 size={15} color={Colors.success} />
              <Text style={styles.doneText}>READY // NEXT SET</Text>
            </View>
            <Text style={styles.dismissHint}>TAP TO RESET</Text>
          </View>
          <View style={styles.segmentTrack}>
            {Array.from({ length: SEGMENTS }).map((_, i) => (
              <View
                key={i}
                style={[styles.segment, { backgroundColor: Colors.success, borderColor: Colors.success }]}
              />
            ))}
          </View>
        </TouchableOpacity>
      ) : isRunning ? (
        <View style={[styles.gaugeBox, styles.gaugeRunning]}>
          <View style={styles.gaugeTopRow}>
            <View style={styles.leftRow}>
              <View style={[styles.statusPip, { backgroundColor: primaryGaugeColor }]} />
              <Text style={styles.runningLabel}>REST INTERVAL</Text>
            </View>
            <View style={styles.controlsRow}>
              <TouchableOpacity style={styles.miniBtn} onPress={() => onAdjust(-15)} activeOpacity={0.75}>
                <Text style={styles.miniBtnText}>-15S</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.miniBtn} onPress={() => onAdjust(15)} activeOpacity={0.75}>
                <Text style={styles.miniBtnText}>+15S</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.stopBtn}
                onPress={onStop}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Stop rest timer"
              >
                <X size={13} color={Colors.danger} strokeWidth={2.5} />
                <Text style={styles.stopBtnText}>STOP</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.countdownRow}>
            <Text style={styles.countdownText}>{formatCountdown(remaining || 0)}</Text>
            <Text style={styles.targetText}>TARGET {formatCountdown(total)}</Text>
          </View>

          <View style={styles.segmentTrack}>
            {Array.from({ length: SEGMENTS }).map((_, i) => {
              const isLit = i < filledSegments;
              const isTail = i >= SEGMENTS - 4;
              const fill = isLit ? (isTail ? finalAlertColor : primaryGaugeColor) : Colors.cardElevated;
              return (
                <View
                  key={i}
                  style={[
                    styles.segment,
                    {
                      backgroundColor: fill,
                      borderColor: isLit ? 'transparent' : Colors.cardBorder,
                    },
                  ]}
                />
              );
            })}
          </View>
        </View>
      ) : (
        <View style={styles.idleBar}>
          <TouchableOpacity
            style={styles.startBtn}
            onPress={handleStartPress}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Start ${formatRestShort(restSeconds)} rest timer`}
          >
            <View style={styles.playBadge}>
              <Play size={10} color={Colors.buttonText} fill={Colors.buttonText} />
            </View>
            <Text style={styles.startBtnText}>START REST</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.durationBtn}
            onPress={() => setPickerVisible(true)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Change rest duration"
          >
            <Timer size={13} color={Colors.textSecondary} />
            <Text style={styles.durationBtnText}>{formatRestShort(restSeconds)}</Text>
            <ChevronDown size={13} color={Colors.textMuted} />
          </TouchableOpacity>
        </View>
      )}

      {/* Cockpit Duration Picker Modal */}
      <Modal
        visible={pickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.leftRow}>
                <Timer size={16} color={Colors.primary} />
                <Text style={styles.modalTitle}>REST INTERVAL</Text>
              </View>
              <TouchableOpacity onPress={() => setPickerVisible(false)} style={styles.modalClose}>
                <X size={18} color={Colors.textSecondary} />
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

            <Text style={styles.savedNote}>SAVED TO THIS EXERCISE AUTOMATICALLY</Text>
          </View>
        </View>
      </Modal>
    </>
  );
});

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
    idleBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 12,
    },
    startBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: Colors.cardElevated,
      borderWidth: 1,
      borderColor: Colors.borderLight,
      borderRadius: 4,
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    playBadge: {
      width: 18,
      height: 18,
      borderRadius: 3,
      backgroundColor: Colors.buttonBg,
      alignItems: 'center',
      justifyContent: 'center',
      paddingLeft: 1,
    },
    startBtnText: {
      fontFamily: FontFamily.displayBold,
      fontSize: 12,
      color: Colors.text,
      letterSpacing: 1.0,
    },
    durationBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: Colors.backgroundSecondary,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      borderRadius: 4,
      paddingVertical: 8,
      paddingHorizontal: 10,
    },
    durationBtnText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 12,
      color: Colors.text,
      fontVariant: ['tabular-nums'],
    },
    gaugeBox: {
      backgroundColor: Colors.backgroundSecondary,
      borderWidth: 1,
      borderColor: Colors.borderLight,
      borderRadius: 6,
      padding: 10,
      marginBottom: 12,
      gap: 8,
    },
    gaugeRunning: {
      borderColor: Colors.primaryBorder,
    },
    gaugeDone: {
      backgroundColor: Colors.successGlow,
      borderColor: Colors.success,
    },
    gaugeTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    leftRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    statusPip: {
      width: 7,
      height: 7,
      borderRadius: 1,
    },
    runningLabel: {
      fontFamily: FontFamily.monoBold,
      fontSize: 10,
      color: Colors.textSecondary,
      letterSpacing: 1.1,
    },
    countdownRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
    },
    countdownText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 28,
      lineHeight: 32,
      color: Colors.text,
      letterSpacing: -0.5,
      fontVariant: ['tabular-nums'],
    },
    targetText: {
      fontFamily: FontFamily.monoMedium,
      fontSize: 10,
      color: Colors.textMuted,
      letterSpacing: 0.8,
      fontVariant: ['tabular-nums'],
    },
    segmentTrack: {
      flexDirection: 'row',
      gap: 3,
      height: 10,
    },
    segment: {
      flex: 1,
      borderRadius: 1,
      borderWidth: 1,
    },
    doneText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 11,
      color: Colors.success,
      letterSpacing: 0.9,
    },
    dismissHint: {
      fontFamily: FontFamily.monoBold,
      fontSize: 10,
      color: Colors.success,
      letterSpacing: 0.8,
    },
    controlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    miniBtn: {
      minHeight: 32,
      backgroundColor: Colors.card,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      borderRadius: 3,
      paddingHorizontal: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    miniBtnText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 11,
      color: Colors.text,
    },
    stopBtn: {
      minHeight: 32,
      paddingHorizontal: 10,
      borderRadius: 3,
      backgroundColor: Colors.primarySoft,
      borderWidth: 1,
      borderColor: Colors.danger,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    stopBtnText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 10,
      letterSpacing: 0.7,
      color: Colors.danger,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(6, 8, 13, 0.84)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    modalCard: {
      width: '100%',
      maxWidth: 340,
      backgroundColor: Colors.card,
      borderWidth: 1,
      borderColor: Colors.borderLight,
      borderRadius: 6,
      padding: 18,
      gap: 14,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    modalTitle: {
      fontFamily: FontFamily.displayBold,
      fontSize: 14,
      color: Colors.text,
      letterSpacing: 1.0,
    },
    modalClose: {
      padding: 4,
    },
    currentBox: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: Colors.cardElevated,
      borderRadius: 4,
      padding: 10,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
    },
    stepBtn: {
      width: 36,
      height: 36,
      borderRadius: 4,
      backgroundColor: Colors.card,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    currentDuration: {
      fontFamily: FontFamily.monoBold,
      fontSize: 26,
      color: Colors.primary,
      fontVariant: ['tabular-nums'],
    },
    presetGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      justifyContent: 'center',
    },
    presetBtn: {
      width: '31%',
      paddingVertical: 9,
      borderRadius: 4,
      backgroundColor: Colors.cardElevated,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      alignItems: 'center',
    },
    presetBtnSelected: {
      backgroundColor: Colors.buttonBg,
      borderColor: Colors.buttonBg,
    },
    presetText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 12,
      color: Colors.textSecondary,
    },
    presetTextSelected: {
      color: Colors.buttonText,
    },
    savedNote: {
      fontFamily: FontFamily.monoMedium,
      fontSize: 10,
      color: Colors.textMuted,
      textAlign: 'center',
      letterSpacing: 0.7,
    },
  });
