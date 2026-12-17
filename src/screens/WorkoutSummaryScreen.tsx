import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Award, Check, Sparkles, TrendingUp } from 'lucide-react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { BerzerkMark } from '../components/BerzerkMark';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { ExercisePRHit } from '../database/repositories/prRepository';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { getGroupName, getGroupStyle } from '../utils/workoutGroups';

export interface WorkoutSummaryExercise {
  exerciseId: string;
  exerciseName: string;
  setsCount: number;
  topWeight: number;
  topReps: number;
  best1RM: number;
  volume: number;
  prevVolume: number | null;
  volumeDeltaPct: number | null;
  prevBest1RM: number | null;
  e1rmDeltaPct: number | null;
  prevTopWeight?: number | null;
  prevTopReps?: number | null;
  isBaseline: boolean;
  hasPR: boolean;
}

export interface WorkoutSummaryData {
  workoutName: string;
  durationMinutes: number;
  totalVolume: number;
  totalSets: number;
  prevSessionSets?: number | null;
  prevSessionVolume: number | null;
  sessionVolumeDeltaKg: number | null;
  sessionVolumeDeltaPct: number | null;
  baselineCount: number;
  prsHit: ExercisePRHit[];
  exercises: WorkoutSummaryExercise[];
}

export interface EditedExercisePayload {
  exerciseId: string;
  restSeconds: number;
  model?: string;
  notes?: string;
  sets: { setType: 'N'; repsMin: number; repsMax: number }[];
}

export const WorkoutSummaryScreen: React.FC = () => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();

  const summary: WorkoutSummaryData | undefined = route.params?.summary;
  const routineId: string | undefined = route.params?.routineId;
  const hasSessionEdits: boolean = Boolean(route.params?.hasSessionEdits);
  const editedExercises: EditedExercisePayload[] | undefined = route.params?.editedExercises;

  const [savedToPlan, setSavedToPlan] = useState(false);

  const handleReturnHome = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
    });
  };

  if (!summary) {
    return (
      <View style={[styles.container, styles.fallbackCenter]}>
        <AmbientBackdrop />
        <Text style={styles.heroTitle}>Session Complete</Text>
        <TouchableOpacity
          style={styles.doneBtn}
          onPress={handleReturnHome}
        >
          <Text style={styles.doneBtnText}>DONE · BACK TO HOME</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const grp = getGroupStyle(getGroupName(summary.workoutName));
  const prCount = summary.prsHit.length;
  const improvedCount = summary.exercises.filter(
    (e) => e.e1rmDeltaPct !== null && e.e1rmDeltaPct > 0
  ).length;

  const renderSessionHeadline = (): string => {
    if (prCount > 0) {
      return `Hit ${prCount} new PR${prCount > 1 ? 's' : ''} across ${summary.totalSets} working sets`;
    }
    if (summary.baselineCount > 0) {
      return `First ${summary.workoutName} logged — ${summary.totalSets} working sets recorded as baseline`;
    }
    if (improvedCount > 0) {
      return `${improvedCount} lift${improvedCount > 1 ? 's' : ''} beat previous e1RM · ${summary.totalSets} working sets`;
    }
    if (summary.prevSessionSets != null) {
      return `Logged ${summary.totalSets} working sets across ${summary.exercises.length} exercises (prev ${summary.prevSessionSets} sets)`;
    }
    return `Logged ${summary.totalSets} working sets across ${summary.exercises.length} exercises`;
  };

  const handleSaveToPlan = async () => {
    if (!routineId || !editedExercises || savedToPlan) return;
    await RoutineRepository.saveSessionAsRoutine(routineId, editedExercises);
    setSavedToPlan(true);
  };

  const tileRadius = 4;
  const dockButtonRadius = 4;
  const badgeRadius = 3;

  return (
    <View style={styles.container}>
      <AmbientBackdrop />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(20, insets.top + 12),
            paddingBottom: (hasSessionEdits && routineId ? 168 : 118) + insets.bottom,
          },
        ]}
      >
        {/* Celebration Hero Card */}
        <View style={[styles.heroCard, { borderLeftColor: grp.color || Colors.primary }]}>
          <View style={styles.heroTopRow}>
            <View style={[styles.groupPill, { backgroundColor: Colors.cardElevated, borderColor: grp.color || Colors.primary }]}>
              <Text style={[styles.groupPillText, { color: grp.color || Colors.primary }]}>
                {summary.workoutName.toUpperCase()} · COMPLETE
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {prCount > 0 ? (
                <View style={styles.prBadgePill}>
                  <Award size={13} color={Colors.gold} />
                  <Text style={styles.prBadgeText}>
                    {prCount} PR{prCount > 1 ? 's' : ''} Hit
                  </Text>
                </View>
              ) : summary.baselineCount > 0 ? (
                <View style={styles.baselineBadgePill}>
                  <Sparkles size={13} color={Colors.sky} />
                  <Text style={styles.baselineBadgeText}>Baseline Set</Text>
                </View>
              ) : (
                <View style={styles.completeBadgePill}>
                  <Check size={13} color={Colors.success} />
                  <Text style={styles.completeBadgeText}>Complete</Text>
                </View>
              )}
              <BerzerkMark size={18} />
            </View>
          </View>

          <Text style={styles.heroTitle}>Session Recap</Text>
          <Text
            style={[
              styles.heroHeadline,
              { color: prCount > 0 ? Colors.gold : Colors.primary },
            ]}
          >
            {renderSessionHeadline()}
          </Text>

          <View style={styles.heroStatsRow}>
            <View style={[styles.heroStatTile, { borderRadius: tileRadius }]}>
              <Text style={styles.heroStatVal}>{summary.durationMinutes}m</Text>
              <Text style={styles.heroStatLbl}>DURATION</Text>
            </View>
            <View style={[styles.heroStatTile, { borderRadius: tileRadius }]}>
              <Text style={[styles.heroStatVal, { color: Colors.primary }]}>
                {summary.totalSets}
              </Text>
              <Text style={styles.heroStatLbl}>WORKING SETS</Text>
            </View>
            <View style={[styles.heroStatTile, { borderRadius: tileRadius }]}>
              <Text
                style={[
                  styles.heroStatVal,
                  prCount > 0 ? { color: Colors.gold } : undefined,
                ]}
              >
                {prCount > 0 ? prCount : summary.exercises.length}
              </Text>
              <Text style={styles.heroStatLbl}>
                {prCount > 0 ? (prCount === 1 ? 'PR HIT' : 'PRS HIT') : 'EXERCISES'}
              </Text>
            </View>
          </View>
        </View>

        {/* Personal Records Section (Session 2+ true PRs) */}
        {prCount > 0 ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionHeader, { color: Colors.gold }]}>
                PERSONAL RECORDS
              </Text>
              <Text style={styles.sectionSub}>{prCount} new best{prCount > 1 ? 's' : ''}</Text>
            </View>

            <View style={styles.listGap}>
              {summary.prsHit.map((hit, idx) => (
                <View key={`${hit.exerciseId}_${hit.prType}_${idx}`} style={styles.prItemCard}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={styles.prNameRow}>
                      <Text style={styles.prName} numberOfLines={1}>
                        {hit.exerciseName}
                      </Text>
                      <View style={[styles.prTypePill, { borderRadius: 6 }]}>
                        <Text style={styles.prTypeText}>
                          {hit.prType === '1RM' ? '1RM PR' : 'WEIGHT PR'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.prDetailText}>
                      {hit.topSetLabel} ({hit.newValue} kg{hit.prType === '1RM' ? ' e1RM' : ''})
                    </Text>
                  </View>

                  <View style={styles.prDeltaCol}>
                    <Text style={styles.prDeltaPct}>+{hit.deltaPct}%</Text>
                    <Text style={styles.prDeltaAbs}>+{hit.deltaValue} kg</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ) : summary.baselineCount > 0 ? (
          <View style={styles.baselineInfoCard}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.baselineInfoTitle}>Baseline Targets Recorded</Text>
              <Text style={styles.baselineInfoSub}>
                Saved {summary.baselineCount} first-time lift baseline
                {summary.baselineCount > 1 ? 's' : ''}. PR &amp; % progression badges unlock when you beat these numbers next session.
              </Text>
            </View>
            <View style={[styles.newChip, { borderRadius: badgeRadius }]}>
              <Text style={styles.newChipText}>NEW</Text>
            </View>
          </View>
        ) : null}

        {/* Lift-by-Lift Progression */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleIcon}>
              <TrendingUp size={14} color={Colors.textSecondary} />
              <Text style={styles.sectionHeader}>LIFT PROGRESSION</Text>
            </View>
            <Text style={styles.sectionSub}>vs previous session</Text>
          </View>

          <View style={styles.listGap}>
            {summary.exercises.map((ex, idx) => {
              let badgeText = 'MATCHED';
              let badgeBg = 'rgba(255, 255, 255, 0.08)';
              let badgeColor = Colors.textSecondary;

              if (ex.isBaseline && ex.e1rmDeltaPct === null) {
                badgeText = 'BASELINE';
                badgeBg = 'rgba(158, 216, 245, 0.16)';
                badgeColor = Colors.sky;
              } else if (ex.e1rmDeltaPct !== null) {
                if (ex.e1rmDeltaPct > 0) {
                  badgeText = `↑ +${ex.e1rmDeltaPct}%`;
                  badgeBg = 'rgba(48, 209, 88, 0.16)';
                  badgeColor = Colors.success;
                } else if (ex.e1rmDeltaPct < 0) {
                  badgeText = `↓ ${ex.e1rmDeltaPct}%`;
                  badgeBg = 'rgba(255, 159, 10, 0.16)';
                  badgeColor = Colors.warning;
                } else {
                  badgeText = '= 0.0%';
                }
              } else {
                badgeText = `${ex.setsCount} SETS`;
                badgeBg = 'rgba(158, 216, 245, 0.16)';
                badgeColor = Colors.sky;
              }

              const prevLabel =
                ex.prevTopWeight && ex.prevTopWeight > 0 && ex.prevTopReps
                  ? ` · Prev: ${ex.prevTopWeight} kg × ${ex.prevTopReps}`
                  : ex.prevBest1RM
                  ? ` · Prev e1RM: ${ex.prevBest1RM} kg`
                  : '';

              return (
                <View key={`${ex.exerciseId}_${idx}`} style={styles.exCard}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={styles.exNameRow}>
                      <Text style={styles.exName} numberOfLines={1}>
                        {ex.exerciseName}
                      </Text>
                      {ex.hasPR ? <Award size={14} color={Colors.gold} /> : null}
                    </View>

                    <Text style={styles.exTopSet}>
                      {ex.topWeight > 0
                        ? `Top: ${ex.topWeight} kg × ${ex.topReps}${
                            ex.best1RM > 0 ? ` · e1RM ${Math.round(ex.best1RM * 10) / 10} kg` : ''
                          }`
                        : `${ex.setsCount} working set${ex.setsCount === 1 ? '' : 's'} (top ${ex.topReps} reps)`}
                    </Text>

                    <Text style={styles.exVolText}>
                      {ex.setsCount} working set{ex.setsCount === 1 ? '' : 's'}
                      {prevLabel}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.deltaBadge,
                      { backgroundColor: badgeBg, borderRadius: badgeRadius },
                    ]}
                  >
                    <Text style={[styles.deltaBadgeText, { color: badgeColor }]}>
                      {badgeText}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Cockpit Dock */}
      <View
        style={[
          styles.dockWrapper,
          { paddingBottom: Math.max(16, insets.bottom + 8) },
        ]}
        pointerEvents="box-none"
      >
        <View style={styles.dockSurface}>
          {hasSessionEdits && routineId ? (
            <TouchableOpacity
              style={[
                styles.saveEditsBtn,
                { borderRadius: dockButtonRadius },
                savedToPlan && styles.saveEditsBtnDone,
              ]}
              disabled={savedToPlan}
              onPress={handleSaveToPlan}
              activeOpacity={0.8}
            >
              <Text style={styles.saveEditsText}>
                {savedToPlan ? 'Saved edits to plan ✓' : 'Save session edits to plan'}
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={[styles.doneBtn, { borderRadius: dockButtonRadius }]}
            onPress={handleReturnHome}
            activeOpacity={0.85}
          >
            <Text style={styles.doneBtnText}>DONE · BACK TO HOME</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  fallbackCenter: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 16,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    gap: 18,
  },
  heroCard: {
    backgroundColor: Colors.card,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderLeftWidth: 5,
    borderLeftColor: Colors.primary,
    padding: 16,
    gap: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  groupPill: {
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 3,
    borderWidth: 1,
  },
  groupPillText: {
    fontSize: 11,
    fontWeight: '900',
    color: Colors.buttonText,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  prBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.goldGlow,
    borderWidth: 1,
    borderColor: Colors.gold,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 3,
  },
  prBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: Colors.gold,
  },
  baselineBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.accentSoft,
    borderWidth: 1,
    borderColor: Colors.accent,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 3,
  },
  baselineBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: Colors.sky,
  },
  completeBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.successGlow,
    borderWidth: 1,
    borderColor: Colors.success,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 3,
  },
  completeBadgeText: {
    fontSize: 11,
    fontWeight: '900',
    color: Colors.success,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  heroHeadline: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
    maxWidth: 520,
  },
  heroStatsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  heroStatTile: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 2,
  },
  heroStatVal: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
  },
  heroStatLbl: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  sectionTitleIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '900',
    color: Colors.textSecondary,
    letterSpacing: 0.8,
  },
  sectionSub: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  listGap: {
    gap: 10,
  },
  prItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.gold,
    borderLeftWidth: 4,
    borderRadius: 6,
    padding: 13,
  },
  prNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  prName: {
    fontSize: 14,
    fontWeight: '900',
    color: Colors.text,
    flexShrink: 1,
  },
  prTypePill: {
    backgroundColor: Colors.gold,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  prTypeText: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.buttonText,
  },
  prDetailText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  prDeltaCol: {
    alignItems: 'flex-end',
  },
  prDeltaPct: {
    fontSize: 15,
    fontWeight: '900',
    color: Colors.success,
  },
  prDeltaAbs: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.success,
  },
  baselineInfoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderLeftWidth: 4,
    borderLeftColor: Colors.accent,
    borderRadius: 6,
    padding: 14,
  },
  baselineInfoTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: Colors.text,
  },
  baselineInfoSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
    maxWidth: 520,
  },
  newChip: {
    backgroundColor: 'rgba(158, 216, 245, 0.16)',
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  newChipText: {
    fontSize: 11,
    fontWeight: '900',
    color: Colors.sky,
  },
  exCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 6,
    padding: 13,
  },
  exNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  exName: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
    flexShrink: 1,
  },
  exTopSet: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  exVolText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.sky,
  },
  deltaBadge: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  deltaBadgeText: {
    fontSize: 12,
    fontWeight: '900',
  },
  dockWrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 0,
  },
  dockSurface: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 6,
    padding: 8,
    gap: 8,
  },
  saveEditsBtn: {
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  saveEditsBtnDone: {
    borderColor: Colors.success,
    backgroundColor: Colors.successGlow,
  },
  saveEditsText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
  },
  doneBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontSize: 14,
    fontWeight: '900',
    color: Colors.buttonText,
    letterSpacing: 0.4,
  },
});
