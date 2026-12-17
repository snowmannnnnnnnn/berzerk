import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Award, History, Trophy, X } from 'lucide-react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { ChartLine } from './ChartLine';
import { PRRepository } from '../database/repositories/prRepository';
import {
  ExerciseSessionHistoryItem,
  formatSessionSetsLine,
  WorkoutLogRepository,
} from '../database/repositories/workoutLogRepository';
import { formatShortSessionDate } from '../utils/dateUtils';
import { Exercise, PersonalRecord } from '../types';

interface ExerciseHistoryPeekModalProps {
  visible: boolean;
  exercise: Exercise | null;
  onClose: () => void;
}

export const ExerciseHistoryPeekModal: React.FC<ExerciseHistoryPeekModalProps> = ({
  visible,
  exercise,
  onClose,
}) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(false);
  const [prs, setPrs] = useState<PersonalRecord[]>([]);
  const [chartData, setChartData] = useState<{ date: string; value: number }[]>([]);
  const [sessions, setSessions] = useState<ExerciseSessionHistoryItem[]>([]);

  useEffect(() => {
    if (!visible || !exercise) return;
    let cancelled = false;
    setLoading(true);

    Promise.all([
      PRRepository.getByExercise(exercise.id),
      WorkoutLogRepository.getExerciseHistory(exercise.id),
      WorkoutLogRepository.getExerciseSessionHistory(exercise.id, 15),
    ])
      .then(([records, history, sessionItems]) => {
        if (cancelled) return;
        setPrs(records);
        setChartData(
          history.map((h) => ({
            date: h.date,
            value: h.estimated1RM,
          }))
        );
        setSessions(sessionItems);
      })
      .catch(() => {
        if (!cancelled) {
          setPrs([]);
          setChartData([]);
          setSessions([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, exercise?.id]);

  if (!exercise) return null;

  const best1RM = prs.find((p) => p.prType === 'best_1rm')?.value || 0;
  const heaviestWeight = prs.find((p) => p.prType === 'heaviest_weight')?.value || 0;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: Math.max(20, insets.bottom + 12) }]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.title} numberOfLines={2}>
                {exercise.name}
              </Text>
              <Text style={styles.subtitle}>
                {exercise.category} • {exercise.equipment}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close exercise history"
            >
              <X size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {exercise.personalNote ? (
            <View style={styles.setupChip}>
              <Text style={styles.setupChipText} numberOfLines={2}>
                SETUP: {exercise.personalNote}
              </Text>
            </View>
          ) : null}

          {loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator color={Colors.primary} />
              <Text style={styles.loadingText}>Loading exercise telemetry...</Text>
            </View>
          ) : (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {/* Compact PR Strip */}
              <View style={styles.prRow}>
                <View style={styles.prBox}>
                  <View style={styles.prBoxHead}>
                    <Trophy size={12} color={Colors.gold} />
                    <Text style={styles.prBoxLabel}>BEST e1RM</Text>
                  </View>
                  <Text style={styles.prBoxVal}>
                    {best1RM > 0 ? `${best1RM} kg` : '—'}
                  </Text>
                </View>

                <View style={styles.prBox}>
                  <View style={styles.prBoxHead}>
                    <Trophy size={12} color={Colors.primary} />
                    <Text style={styles.prBoxLabel}>HEAVIEST</Text>
                  </View>
                  <Text style={styles.prBoxVal}>
                    {heaviestWeight > 0 ? `${heaviestWeight} kg` : '—'}
                  </Text>
                </View>
              </View>

              {/* 1RM Progression Chart */}
              <View style={styles.chartBox}>
                <Text style={styles.sectionLabel}>ESTIMATED 1RM PROGRESSION</Text>
                <ChartLine
                  data={chartData}
                  height={145}
                  color={Colors.primary}
                  unit="kg"
                />
              </View>

              {/* Past Sessions List */}
              <View style={styles.sectionHeaderRow}>
                <View style={styles.sectionTitleGroup}>
                  <History size={13} color={Colors.textSecondary} />
                  <Text style={styles.sectionLabel}>PAST SESSIONS</Text>
                </View>
                <Text style={styles.sectionCount}>
                  {sessions.length > 0 ? `Last ${sessions.length}` : '0 logged'}
                </Text>
              </View>

              {sessions.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No past sessions logged yet.</Text>
                </View>
              ) : (
                <View style={styles.sessionsCard}>
                  {sessions.map((s, idx) => (
                    <View
                      key={s.workoutLogId}
                      style={[styles.sessionRow, idx > 0 && styles.sessionRowBorder]}
                    >
                      <View style={styles.sessionTopRow}>
                        <Text style={styles.sessionTitle} numberOfLines={1}>
                          {formatShortSessionDate(s.date)} · {s.workoutName}
                        </Text>
                        <View style={styles.sessionRightMeta}>
                          {s.hasPr ? (
                            <View style={styles.prChip}>
                              <Award size={10} color={Colors.gold} />
                              <Text style={styles.prChipText}>PR</Text>
                            </View>
                          ) : null}
                          {s.best1RM > 0 ? (
                            <Text style={styles.sessionE1rm}>e1RM {s.best1RM} kg</Text>
                          ) : null}
                        </View>
                      </View>

                      <Text style={styles.sessionSetsLine}>
                        {formatSessionSetsLine(s.sets)}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.72)',
      justifyContent: 'flex-end',
    },
    sheet: {
      height: '82%',
      backgroundColor: Colors.card,
      borderTopWidth: 1,
      borderTopColor: Colors.borderLight,
      borderTopLeftRadius: 8,
      borderTopRightRadius: 8,
      paddingHorizontal: 18,
      paddingTop: 18,
      gap: 12,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
    },
    title: {
      fontFamily: FontFamily.displayBold,
      fontSize: 18,
      letterSpacing: 0.4,
      textTransform: 'uppercase',
      color: Colors.text,
    },
    subtitle: {
      fontFamily: FontFamily.monoMedium,
      fontSize: 10,
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      color: Colors.textSecondary,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 4,
      backgroundColor: Colors.cardElevated,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    setupChip: {
      paddingVertical: 5,
      paddingHorizontal: 9,
      borderRadius: 4,
      backgroundColor: Colors.primarySoft,
      borderWidth: 1,
      borderColor: Colors.primaryBorder,
    },
    setupChipText: {
      fontFamily: FontFamily.monoMedium,
      fontSize: 11,
      color: Colors.primary,
    },
    loadingWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },
    loadingText: {
      fontFamily: FontFamily.monoMedium,
      fontSize: 11,
      color: Colors.textSecondary,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      gap: 12,
      paddingBottom: 16,
    },
    prRow: {
      flexDirection: 'row',
      gap: 10,
    },
    prBox: {
      flex: 1,
      backgroundColor: Colors.cardElevated,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      borderRadius: 6,
      paddingVertical: 10,
      paddingHorizontal: 12,
      gap: 4,
    },
    prBoxHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    prBoxLabel: {
      fontFamily: FontFamily.monoBold,
      fontSize: 10,
      letterSpacing: 0.6,
      color: Colors.textSecondary,
    },
    prBoxVal: {
      fontFamily: FontFamily.monoBold,
      fontSize: 16,
      color: Colors.text,
      fontVariant: ['tabular-nums'],
    },
    chartBox: {
      backgroundColor: Colors.cardElevated,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      borderRadius: 6,
      padding: 12,
      gap: 8,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 2,
    },
    sectionTitleGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    sectionLabel: {
      fontFamily: FontFamily.monoBold,
      fontSize: 10,
      letterSpacing: 0.8,
      color: Colors.textSecondary,
    },
    sectionCount: {
      fontFamily: FontFamily.monoMedium,
      fontSize: 10,
      color: Colors.textMuted,
    },
    emptyBox: {
      backgroundColor: Colors.cardElevated,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      borderRadius: 6,
      padding: 16,
      alignItems: 'center',
    },
    emptyText: {
      fontSize: 13,
      fontWeight: '600',
      color: Colors.textSecondary,
    },
    sessionsCard: {
      backgroundColor: Colors.cardElevated,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      borderRadius: 6,
      paddingHorizontal: 12,
    },
    sessionRow: {
      paddingVertical: 11,
      gap: 4,
    },
    sessionRowBorder: {
      borderTopWidth: 1,
      borderTopColor: Colors.cardBorder,
    },
    sessionTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    sessionTitle: {
      flex: 1,
      fontSize: 13,
      fontWeight: '700',
      color: Colors.text,
    },
    sessionRightMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    prChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: Colors.goldGlow,
      borderWidth: 1,
      borderColor: Colors.gold,
      borderRadius: 3,
      paddingHorizontal: 5,
      paddingVertical: 1,
    },
    prChipText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 9,
      color: Colors.gold,
    },
    sessionE1rm: {
      fontFamily: FontFamily.monoBold,
      fontSize: 11,
      color: Colors.primary,
      fontVariant: ['tabular-nums'],
    },
    sessionSetsLine: {
      fontFamily: FontFamily.monoMedium,
      fontSize: 12,
      color: Colors.textSecondary,
      fontVariant: ['tabular-nums'],
    },
  });
