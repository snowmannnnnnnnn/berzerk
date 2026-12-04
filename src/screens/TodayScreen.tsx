import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Flame, Play, Calendar as CalendarIcon, Trophy, Plus, Dumbbell, Zap, CheckCircle2 } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { CalendarRepository } from '../database/repositories/calendarRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { PRRepository } from '../database/repositories/prRepository';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { getTodayDateString, formatDate } from '../utils/dateUtils';
import { CalendarSchedule, Routine, WorkoutLog, PersonalRecord } from '../types';

export const TodayScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const [todaySchedule, setTodaySchedule] = useState<CalendarSchedule | null>(null);
  const [recentLogs, setRecentLogs] = useState<WorkoutLog[]>([]);
  const [recentPRs, setRecentPRs] = useState<PersonalRecord[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    const todayStr = getTodayDateString();
    const schedule = await CalendarRepository.getScheduleForDate(todayStr);
    const logs = await WorkoutLogRepository.getAll();
    const prs = await PRRepository.getAll();
    const allRoutines = await RoutineRepository.getAll();

    setTodaySchedule(schedule);
    setRecentLogs(logs.slice(0, 3));
    setRecentPRs(prs.slice(0, 3));
    setRoutines(allRoutines);
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleStartWorkout = (routine?: Routine) => {
    navigation.navigate('ActiveWorkout', { routineId: routine?.id });
  };

  const todayStr = getTodayDateString();
  const formattedToday = formatDate(todayStr);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
    >
      {/* App Branding Hero */}
      <View style={styles.heroRow}>
        <View>
          <View style={styles.brandRow}>
            <Flame size={24} color={Colors.primary} />
            <Text style={styles.brandTitle}>BERZERK</Text>
          </View>
          <Text style={styles.dateSubtext}>{formattedToday}</Text>
        </View>
        <TouchableOpacity
          style={styles.calendarQuickBtn}
          onPress={() => navigation.navigate('Calendar')}
          activeOpacity={0.8}
        >
          <CalendarIcon size={20} color={Colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Today's Scheduled Lift Card */}
      <Text style={styles.sectionHeader}>TODAY'S SCHEDULED LIFT</Text>
      {todaySchedule && todaySchedule.routine ? (
        <Card style={styles.scheduledCard} glow>
          <View style={styles.scheduledHeader}>
            <View style={styles.splitTag}>
              <Zap size={14} color={Colors.primary} />
              <Text style={styles.splitTagText}>{todaySchedule.routine.targetSplit || 'PROGRAM'}</Text>
            </View>
            {todaySchedule.isCompleted ? (
              <View style={styles.completedBadge}>
                <CheckCircle2 size={14} color={Colors.success} />
                <Text style={styles.completedBadgeText}>COMPLETED</Text>
              </View>
            ) : (
              <Badge label="SCHEDULED" variant="primary" />
            )}
          </View>

          <Text style={styles.routineTitle}>{todaySchedule.routine.name}</Text>
          <Text style={styles.routineDesc}>{todaySchedule.routine.description || 'Targeted strength & hypertrophy session'}</Text>

          {/* Exercise list preview */}
          <View style={styles.exercisePreviewList}>
            {(todaySchedule.routine.exercises || []).slice(0, 4).map((re, idx) => (
              <View key={idx} style={styles.exercisePreviewItem}>
                <Text style={styles.exerciseIndexText}>{idx + 1}</Text>
                <Text style={styles.exerciseNameText}>{re.exercise?.name || 'Exercise'}</Text>
                <Text style={styles.exerciseSetsText}>
                  {re.targetSets} sets × {re.targetRepsMin}-{re.targetRepsMax} reps
                </Text>
              </View>
            ))}
            {(todaySchedule.routine.exercises?.length || 0) > 4 ? (
              <Text style={styles.moreExercisesText}>
                + {(todaySchedule.routine.exercises?.length || 0) - 4} more exercises
              </Text>
            ) : null}
          </View>

          <Button
            title={todaySchedule.isCompleted ? 'LIFT AGAIN' : 'START TODAY’S LIFT'}
            icon={<Play size={18} color={Colors.buttonText} fill={Colors.buttonText} />}
            onPress={() => handleStartWorkout(todaySchedule.routine)}
            size="lg"
            style={styles.startBtn}
          />
        </Card>
      ) : (
        <Card style={styles.emptyScheduleCard}>
          <Dumbbell size={36} color={Colors.textMuted} />
          <Text style={styles.noWorkoutTitle}>Rest Day / No Workout Scheduled</Text>
          <Text style={styles.noWorkoutSub}>
            Take a planned recovery day, assign a workout from your calendar, or start an empty session right now.
          </Text>
          <View style={styles.emptyActionRow}>
            <Button
              title="Quick Start Empty Session"
              variant="primary"
              size="md"
              icon={<Play size={16} color={Colors.buttonText} />}
              onPress={() => handleStartWorkout()}
            />
            <Button
              title="Open Month Plan"
              variant="secondary"
              size="md"
              icon={<CalendarIcon size={16} color={Colors.text} />}
              onPress={() => navigation.navigate('Calendar')}
            />
          </View>
        </Card>
      )}

      {/* Quick Launch From Template Library */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionHeader}>QUICK LAUNCH TEMPLATE</Text>
        <TouchableOpacity onPress={() => navigation.navigate('WorkoutsLibrary')}>
          <Text style={styles.seeAllText}>VIEW ALL</Text>
        </TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
        {routines.map((r) => (
          <TouchableOpacity
            key={r.id}
            style={styles.quickRoutineCard}
            onPress={() => handleStartWorkout(r)}
            activeOpacity={0.8}
          >
            <View style={[styles.colorBar, { backgroundColor: r.colorHex || Colors.primary }]} />
            <Text style={styles.quickRoutineName} numberOfLines={1}>
              {r.name}
            </Text>
            <Text style={styles.quickRoutineMeta}>
              {r.exercises?.length || 0} exercises • {r.targetSplit || 'Split'}
            </Text>
            <View style={styles.quickLaunchArrow}>
              <Play size={12} color={Colors.primary} fill={Colors.primary} />
              <Text style={styles.quickLaunchText}>START</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Recent PR Milestones */}
      {recentPRs.length > 0 ? (
        <View style={styles.prSection}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.prHeaderBadge}>
              <Trophy size={16} color={Colors.gold} />
              <Text style={styles.sectionHeader}>RECENT PR ACHIEVEMENTS</Text>
            </View>
          </View>

          <View style={styles.prList}>
            {recentPRs.map((pr) => (
              <Card key={pr.id} style={styles.prCard}>
                <View style={styles.prLeft}>
                  <Text style={styles.prExerciseName}>{pr.exerciseName}</Text>
                  <Text style={styles.prMetaText}>
                    {pr.prType === 'best_1rm' ? 'Estimated 1RM' : 'Max Weight'} • {pr.weight} kg × {pr.reps} reps
                  </Text>
                </View>
                <View style={styles.prRight}>
                  <Text style={styles.prValueText}>{pr.value}</Text>
                  <Text style={styles.prUnitText}>KG</Text>
                </View>
              </Card>
            ))}
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  heroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
    paddingTop: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: 2,
  },
  dateSubtext: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  calendarQuickBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 1,
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 10,
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
  },
  scheduledCard: {
    padding: 18,
    borderRadius: 16,
  },
  scheduledHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  splitTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 59, 48, 0.15)',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
  },
  splitTagText: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(48, 209, 88, 0.15)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  completedBadgeText: {
    color: Colors.success,
    fontSize: 11,
    fontWeight: '800',
  },
  routineTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 4,
  },
  routineDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 16,
  },
  exercisePreviewList: {
    backgroundColor: Colors.cardElevated,
    borderRadius: 12,
    padding: 12,
    marginBottom: 18,
    gap: 8,
  },
  exercisePreviewItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exerciseIndexText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
    width: 16,
  },
  exerciseNameText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  exerciseSetsText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  moreExercisesText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  startBtn: {
    width: '100%',
  },
  emptyScheduleCard: {
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  noWorkoutTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  noWorkoutSub: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyActionRow: {
    flexDirection: 'column',
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  horizontalScroll: {
    gap: 12,
    paddingBottom: 4,
  },
  quickRoutineCard: {
    width: 200,
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  colorBar: {
    height: 4,
    width: 30,
    borderRadius: 2,
    marginBottom: 10,
  },
  quickRoutineName: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 4,
  },
  quickRoutineMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  quickLaunchArrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  quickLaunchText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  prSection: {
    marginTop: 10,
  },
  prHeaderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  prList: {
    gap: 10,
  },
  prCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
  },
  prLeft: {
    flex: 1,
  },
  prExerciseName: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 2,
  },
  prMetaText: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  prRight: {
    alignItems: 'flex-end',
  },
  prValueText: {
    fontSize: 20,
    fontWeight: '900',
    color: Colors.gold,
  },
  prUnitText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
});
