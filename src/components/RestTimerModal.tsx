import React, { useEffect, useState } from 'react';
import { AppState, View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { Timer, X, Plus, Minus, Play, Square } from 'lucide-react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { formatCountdown, formatRestShort } from '../utils/restRules';

interface RestTimerModalProps {
  visible: boolean;
  onClose: () => void;
  restEndsAt: number | null;
  total: number;
  exerciseName?: string;
  defaultSeconds: number;
  onStart: (seconds: number) => void;
  onAdjust: (delta: number) => void;
  onStop: () => void;
}

const SEGMENTS = 20;

function computeRemaining(endsAt: number | null): number | null {
  if (endsAt === null) return null;
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
}

export const RestTimerModal: React.FC<RestTimerModalProps> = React.memo(({
  visible,
  onClose,
  restEndsAt,
  total,
  exerciseName,
  defaultSeconds,
  onStart,
  onAdjust,
  onStop,
}) => {
  const { colors: Colors, paletteId } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [remaining, setRemaining] = useState<number | null>(() => computeRemaining(restEndsAt));

  // Only tick while modal is actually visible and app is foregrounded
  useEffect(() => {
    setRemaining(computeRemaining(restEndsAt));
    if (!visible || restEndsAt === null) return;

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
  }, [visible, restEndsAt]);
  const isRunning = remaining !== null && remaining > 0;
  const isDone = remaining === 0;
  const displaySec = remaining !== null ? remaining : defaultSeconds;
  const ratio =
    isDone ? 1 : isRunning && total > 0 ? Math.min(1, Math.max(0, (remaining || 0) / total)) : 1;
  const filledSegments = Math.round(ratio * SEGMENTS);

  const primaryGauge = paletteId === 'triax' ? Colors.hazard : Colors.primary;
  const tailGauge = paletteId === 'triax' ? Colors.primary : Colors.accent;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Timer size={17} color={Colors.primary} />
              <Text style={styles.headerTitle}>REST INTERVAL</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {exerciseName ? (
            <Text style={styles.exLabel} numberOfLines={1}>
              {exerciseName.toUpperCase()}
            </Text>
          ) : null}

          {/* Horizontal Cockpit Gauge Panel */}
          <View style={[styles.gaugePanel, isDone && styles.gaugePanelDone]}>
            <Text style={[styles.timeText, isDone && { color: Colors.success }]}>
              {formatCountdown(displaySec)}
            </Text>
            <Text style={[styles.timeSubtext, isDone && { color: Colors.success }]}>
              {isDone
                ? 'READY // NEXT SET'
                : isRunning
                ? `TARGET ${formatCountdown(total)}`
                : 'STANDBY // READY TO START'}
            </Text>

            <View style={styles.segmentTrack}>
              {Array.from({ length: SEGMENTS }).map((_, i) => {
                const isLit = isDone || (isRunning && i < filledSegments);
                const isTail = i >= SEGMENTS - 4;
                const fill = isDone
                  ? Colors.success
                  : isLit
                  ? isTail
                    ? tailGauge
                    : primaryGauge
                  : Colors.card;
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

          <View style={styles.adjustRow}>
            <TouchableOpacity
              style={[styles.adjustBtn, !isRunning && styles.disabledBtn]}
              disabled={!isRunning}
              onPress={() => onAdjust(-15)}
            >
              <Minus size={16} color={Colors.text} />
              <Text style={styles.adjustText}>15S</Text>
            </TouchableOpacity>

            {isRunning || isDone ? (
              <TouchableOpacity style={[styles.playBtn, styles.stopBtn]} onPress={onStop}>
                <Square size={13} color={Colors.dangerText} fill={Colors.dangerText} />
                <Text style={styles.stopBtnText}>STOP</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.playBtn, styles.startBtn]}
                onPress={() => onStart(defaultSeconds)}
              >
                <Play size={13} color={Colors.buttonText} fill={Colors.buttonText} />
                <Text style={styles.startBtnText}>START</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.adjustBtn, !isRunning && styles.disabledBtn]}
              disabled={!isRunning}
              onPress={() => onAdjust(15)}
            >
              <Plus size={16} color={Colors.text} />
              <Text style={styles.adjustText}>15S</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.presetRow}>
            {[60, 90, 120, 180, 240].map((preset) => {
              const selected = total === preset && isRunning;
              return (
                <TouchableOpacity
                  key={preset}
                  style={[styles.presetBtn, selected && styles.presetBtnSelected]}
                  onPress={() => onStart(preset)}
                >
                  <Text style={[styles.presetText, selected && styles.presetTextSelected]}>
                    {formatRestShort(preset)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
});

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(6, 8, 13, 0.86)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    container: {
      width: '100%',
      maxWidth: 376,
      backgroundColor: Colors.card,
      borderWidth: 1,
      borderColor: Colors.borderLight,
      borderRadius: 6,
      padding: 18,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    headerTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    headerTitle: {
      fontFamily: FontFamily.displayBold,
      fontSize: 15,
      color: Colors.text,
      letterSpacing: 1.1,
    },
    closeBtn: {
      padding: 4,
    },
    exLabel: {
      fontFamily: FontFamily.monoMedium,
      fontSize: 11,
      color: Colors.textSecondary,
      letterSpacing: 0.7,
      marginBottom: 12,
    },
    gaugePanel: {
      backgroundColor: Colors.cardElevated,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      borderRadius: 6,
      paddingVertical: 18,
      paddingHorizontal: 14,
      alignItems: 'center',
      gap: 8,
    },
    gaugePanelDone: {
      borderColor: Colors.success,
      backgroundColor: Colors.successGlow,
    },
    timeText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 52,
      lineHeight: 58,
      color: Colors.text,
      letterSpacing: -1,
      fontVariant: ['tabular-nums'],
    },
    timeSubtext: {
      fontFamily: FontFamily.monoMedium,
      fontSize: 10,
      color: Colors.textMuted,
      letterSpacing: 1.1,
    },
    segmentTrack: {
      flexDirection: 'row',
      gap: 3,
      width: '100%',
      height: 12,
      marginTop: 6,
    },
    segment: {
      flex: 1,
      borderRadius: 1,
      borderWidth: 1,
    },
    adjustRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 14,
      gap: 8,
    },
    adjustBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingVertical: 10,
      paddingHorizontal: 14,
      backgroundColor: Colors.cardElevated,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
    },
    disabledBtn: {
      opacity: 0.4,
    },
    adjustText: {
      fontFamily: FontFamily.monoBold,
      color: Colors.text,
      fontSize: 12,
    },
    playBtn: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 11,
      borderRadius: 4,
    },
    startBtn: {
      backgroundColor: Colors.buttonBg,
    },
    stopBtn: {
      backgroundColor: Colors.danger,
    },
    startBtnText: {
      fontFamily: FontFamily.displayBold,
      color: Colors.buttonText,
      fontSize: 13,
      letterSpacing: 1.0,
    },
    stopBtnText: {
      fontFamily: FontFamily.displayBold,
      color: Colors.dangerText,
      fontSize: 13,
      letterSpacing: 1.0,
    },
    presetRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 12,
      gap: 6,
    },
    presetBtn: {
      flex: 1,
      paddingVertical: 8,
      backgroundColor: Colors.cardElevated,
      borderRadius: 4,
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
      color: Colors.textSecondary,
      fontSize: 11,
    },
    presetTextSelected: {
      color: Colors.buttonText,
    },
  });
