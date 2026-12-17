import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  RefreshControl,
  AppState,
  Animated,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bell,
  Settings,
  Play,
  Edit3,
  Upload,
  SkipForward,
  Check,
  X,
  Moon,
  ChevronRight,
  ChevronLeft,
  Clock,
  Dumbbell,
  Award,
  RotateCcw,
  Trash2,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { getNestedRadius } from '../theme/radius';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { ElapsedClockText } from '../components/LiveClockText';
import { BerzerkMark } from '../components/BerzerkMark';
import { DailyReminderModal } from '../components/DailyReminderModal';
import { CycleRepository, NextUpResult } from '../database/repositories/cycleRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { PRRepository } from '../database/repositories/prRepository';
import { PlanRepository } from '../database/repositories/planRepository';
import { cancelRestEndNotification, getNotificationSettings } from '../utils/notifications';
import {
  ActiveWorkoutDraft,
  clearActiveWorkoutDraft,
  loadActiveWorkoutDraft,
} from '../utils/activeWorkoutDraft';
import { syncBerzerkWidgets } from '../widgets/syncWidgets';
import { endRestLiveActivity } from '../widgets/liveActivityManager';
import {
  addDays,
  formatFriendlyDate,
  getTodayDateString,
  getWeekDates,
  toLocalDateString,
  WeekDayItem,
} from '../utils/dateUtils';
import { estimateRoutineMinutes, formatElapsedTime } from '../utils/restRules';
import { getGroupName, getGroupStyle } from '../utils/workoutGroups';
import {
  DateOverrides,
  getRoutineWeekdaysMap,
  hasWeeklySchedule,
  projectScheduleForDate,
  ShiftScheduleResult,
} from '../utils/scheduleProjection';
import { WeeklySchedule } from '../plan/planTypes';
import { DeloadWindow, PlanMeta, Routine, WorkoutLog } from '../types';

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { colors: Colors, isLight } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [todayStr, setTodayStr] = useState(() => getTodayDateString());
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState(() => getTodayDateString());

  const todayRef = useRef(todayStr);
  const selectedDateRef = useRef(selectedDate);
  const weekOffsetRef = useRef(weekOffset);
  todayRef.current = todayStr;
  selectedDateRef.current = selectedDate;
  weekOffsetRef.current = weekOffset;

  const [activePlan, setActivePlan] = useState<PlanMeta | null>(null);
  const [nextUp, setNextUp] = useState<NextUpResult>(null);
  const [cycle, setCycle] = useState<string[]>([]);
  const [cyclePointer, setCyclePointer] = useState(0);
  const [weeklySchedule, setWeeklySchedule] = useState<WeeklySchedule | null>(null);
  const [dateOverrides, setDateOverrides] = useState<DateOverrides>({});
  const [hasActiveOverrides, setHasActiveOverrides] = useState(false);
  const [pushPreview, setPushPreview] = useState<ShiftScheduleResult | null>(null);
  const [pullPreview, setPullPreview] = useState<ShiftScheduleResult | null>(null);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [weekLogsByDate, setWeekLogsByDate] = useState<Map<string, WorkoutLog[]>>(new Map());
  const [todayDoneLogs, setTodayDoneLogs] = useState<WorkoutLog[]>([]);
  const [activeDeload, setActiveDeload] = useState<DeloadWindow | null>(null);
  const [selectedChip, setSelectedChip] = useState<string>('All');
  const [refreshing, setRefreshing] = useState(false);

  // Modals
  const [reminderVisible, setReminderVisible] = useState(false);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [pointerModalVisible, setPointerModalVisible] = useState(false);
  const [previewRoutine, setPreviewRoutine] = useState<Routine | null>(null);
  const [deleteLogTarget, setDeleteLogTarget] = useState<WorkoutLog | null>(null);
  const [activeDraft, setActiveDraft] = useState<ActiveWorkoutDraft | null>(null);
  const [discardDraftVisible, setDiscardDraftVisible] = useState(false);
  const [weekTrackWidth, setWeekTrackWidth] = useState(0);
  const weekSliderX = useRef(new Animated.Value(0)).current;
  const hasInitializedSlider = useRef(false);

  const weekDays = getWeekDates(addDays(todayStr, weekOffset * 7));
  const selectedDayIdx = weekDays.findIndex((d) => d.dateString === selectedDate);
  const weekSlotWidth = weekTrackWidth > 0 ? weekTrackWidth / 7 : 0;

  useEffect(() => {
    if (weekSlotWidth <= 0 || selectedDayIdx < 0) return;
    const targetX = selectedDayIdx * weekSlotWidth;
    if (!hasInitializedSlider.current) {
      weekSliderX.setValue(targetX);
      hasInitializedSlider.current = true;
      return;
    }
    Animated.spring(weekSliderX, {
      toValue: targetX,
      useNativeDriver: true,
      damping: 26,
      stiffness: 300,
      mass: 0.75,
      overshootClamping: true,
    }).start();
  }, [selectedDayIdx, weekSlotWidth, weekSliderX]);

  // Elapsed time on activeDraft banner is isolated inside ElapsedClockText so HomeScreen
  // never re-renders at 1Hz while a workout draft is running in the background.

  const loadData = useCallback(async (offset = weekOffsetRef.current, effectiveToday = todayRef.current) => {
    const targetWeek = getWeekDates(addDays(effectiveToday, offset * 7));
    const [
      plan,
      next,
      cyc,
      ptr,
      ws,
      overrides,
      activeOverrides,
      ordered,
      deload,
      notifSettings,
      logs,
      doneToday,
      draft,
      pushPrev,
      pullPrev,
    ] = await Promise.all([
      PlanRepository.getActivePlan(),
      CycleRepository.getNextUp(),
      CycleRepository.getCycle(),
      CycleRepository.getPointer(),
      CycleRepository.getWeeklySchedule(),
      CycleRepository.getDateOverrides(),
      CycleRepository.hasActiveDateOverrides(),
      CycleRepository.getOrderedCycleRoutines(),
      CycleRepository.getActiveDeload(effectiveToday),
      getNotificationSettings(),
      WorkoutLogRepository.getLogsBetween(targetWeek[0].dateString, targetWeek[6].dateString),
      WorkoutLogRepository.getLogsForDate(effectiveToday),
      loadActiveWorkoutDraft(),
      CycleRepository.previewScheduleShift('push'),
      CycleRepository.previewScheduleShift('pull'),
    ]);

    const map = new Map<string, WorkoutLog[]>();
    for (const log of logs) {
      const ds = toLocalDateString(new Date(log.startTime));
      const existing = map.get(ds) || [];
      existing.push(log);
      map.set(ds, existing);
    }

    setActivePlan(plan);
    setNextUp(next);
    setCycle(cyc);
    setCyclePointer(ptr);
    setWeeklySchedule(ws);
    setDateOverrides(overrides);
    setHasActiveOverrides(activeOverrides);
    setPushPreview(pushPrev);
    setPullPreview(pullPrev);
    setRoutines(ordered);
    setActiveDeload(deload);
    setReminderEnabled(notifSettings.enabled);
    setWeekLogsByDate(map);
    setTodayDoneLogs(doneToday);
    setActiveDraft(draft);
  }, []);

  const syncDateAndReload = useCallback(
    async (forceWidgetSync = false) => {
      const freshToday = getTodayDateString();
      let nextOffset = weekOffsetRef.current;
      if (freshToday !== todayRef.current) {
        const wasOnOldToday = selectedDateRef.current === todayRef.current;
        todayRef.current = freshToday;
        setTodayStr(freshToday);
        if (wasOnOldToday) {
          selectedDateRef.current = freshToday;
          setSelectedDate(freshToday);
          nextOffset = 0;
          weekOffsetRef.current = 0;
          setWeekOffset(0);
        }
        forceWidgetSync = true;
      }
      await loadData(nextOffset, freshToday);
      if (forceWidgetSync) {
        syncBerzerkWidgets().catch(() => {});
      }
    },
    [loadData]
  );

  useFocusEffect(
    useCallback(() => {
      syncDateAndReload(false).catch((err) => {
        console.warn('HomeScreen loadData failed:', err);
      });
    }, [syncDateAndReload, weekOffset])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && navigation.isFocused()) {
        syncDateAndReload(false).catch((err) => {
          console.warn('HomeScreen AppState reload failed:', err);
        });
      }
    });
    return () => sub.remove();
  }, [navigation, syncDateAndReload]);

  // Live midnight rollover timer so leaving BERZERK open past 12:00 AM slides to the new day automatically
  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      0,
      200
    );
    const msUntilMidnight = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const timer = setTimeout(() => {
      syncDateAndReload(true).catch(() => {});
    }, msUntilMidnight);
    return () => clearTimeout(timer);
  }, [todayStr, syncDateAndReload]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      const freshToday = getTodayDateString();
      todayRef.current = freshToday;
      setTodayStr(freshToday);
      selectedDateRef.current = freshToday;
      setSelectedDate(freshToday);
      weekOffsetRef.current = 0;
      setWeekOffset(0);
      await loadData(0, freshToday);
      syncBerzerkWidgets({ force: true }).catch(() => {});
    } finally {
      setRefreshing(false);
    }
  };

  const handleShiftWeek = (delta: number) => {
    const nextOffset = weekOffset + delta;
    setWeekOffset(nextOffset);
    const nextWeek = getWeekDates(addDays(todayStr, nextOffset * 7));
    setSelectedDate(nextOffset === 0 ? todayStr : nextWeek[0].dateString);
  };

  const handleJumpToday = () => {
    const freshToday = getTodayDateString();
    setTodayStr(freshToday);
    setWeekOffset(0);
    setSelectedDate(freshToday);
  };

  const handleSkipRest = async () => {
    await CycleRepository.skipRest();
    await loadData(weekOffset, todayStr);
  };

  const handlePickCyclePointer = async (index: number) => {
    await CycleRepository.setPointer(index);
    setPointerModalVisible(false);
    await loadData(weekOffset, todayStr);
  };

  const handleShiftSchedule = async (direction: 'push' | 'pull') => {
    if (direction === 'push') {
      await CycleRepository.shiftScheduleForwardOneDay();
    } else {
      await CycleRepository.pullScheduleBackOneDay();
    }
    await loadData(weekOffset, todayStr);
  };

  const handleResetSchedule = async () => {
    await CycleRepository.resetScheduleOverrides();
    await loadData(weekOffset, todayStr);
  };

  const handleConfirmDeleteLog = async () => {
    if (!deleteLogTarget) return;
    const target = deleteLogTarget;
    setDeleteLogTarget(null);
    await WorkoutLogRepository.delete(target.id);
    await PRRepository.rebuildAllFromLogs();
    await CycleRepository.rewindAfterDeletingLog(target.routineId);
    await loadData(weekOffset, todayStr);
  };

  const handleDiscardActiveDraft = async () => {
    setDiscardDraftVisible(false);
    await clearActiveWorkoutDraft();
    await cancelRestEndNotification();
    await endRestLiveActivity();
    setActiveDraft(null);
  };

  // Build unique group chips in cycle order
  const groupChips: string[] = ['All'];
  const seenGroups = new Set<string>();
  for (const r of routines) {
    const grp = getGroupName(r.name);
    const key = grp.toLowerCase();
    if (!seenGroups.has(key)) {
      seenGroups.add(key);
      groupChips.push(grp);
    }
  }

  const activeChip = groupChips.includes(selectedChip) ? selectedChip : 'All';
  const filteredRoutines =
    activeChip === 'All'
      ? routines
      : routines.filter((r) => getGroupName(r.name).toLowerCase() === activeChip.toLowerCase());

  const todayLogs = todayDoneLogs;
  const hasCompletedToday = todayLogs.length > 0;
  const selectedDayLogs = weekLogsByDate.get(selectedDate) || [];
  const isViewingToday = selectedDate === todayStr;
  const isViewingPast = selectedDate < todayStr;
  const nextUpRoutineId = nextUp?.kind === 'workout' ? nextUp.routine.id : null;
  const routineNameMap = new Map(routines.map((r) => [r.id, r.name]));
  const routineById = new Map(routines.map((r) => [r.id, r]));
  const routineWeekdaysMap = getRoutineWeekdaysMap(weeklySchedule);

  const projectedTomorrow = projectScheduleForDate({
    targetDate: addDays(todayStr, 1),
    todayStr,
    hasCompletedToday,
    cycle,
    pointer: cyclePointer,
    routineMap: routineById,
    endDate: activePlan?.endDate,
    weeklySchedule,
    dateOverrides,
  });

  const projectedSelected =
    selectedDate > todayStr
      ? projectScheduleForDate({
          targetDate: selectedDate,
          todayStr,
          hasCompletedToday,
          cycle,
          pointer: cyclePointer,
          routineMap: routineById,
          endDate: activePlan?.endDate,
          weeklySchedule,
          dateOverrides,
        })
      : null;

  let selectedWeekSessions = 0;
  let selectedWeekSets = 0;
  for (const dayLogs of weekLogsByDate.values()) {
    for (const log of dayLogs) {
      selectedWeekSessions += 1;
      const setsCount =
        log.totalSets > 0
          ? log.totalSets
          : (log.sets || []).filter((s) => s.isCompleted).length;
      selectedWeekSets += setsCount;
    }
  }

  const renderWeekDay = (item: WeekDayItem) => {
    const dayLogs = weekLogsByDate.get(item.dateString) || [];
    const hasLogs = dayLogs.length > 0;
    const isSelected = item.dateString === selectedDate;
    const projected = !hasLogs
      ? projectScheduleForDate({
          targetDate: item.dateString,
          todayStr,
          hasCompletedToday,
          cycle,
          pointer: cyclePointer,
          routineMap: routineById,
          endDate: activePlan?.endDate,
          weeklySchedule,
          dateOverrides,
        })
      : null;

    const projectedRingColor =
      projected?.kind === 'workout'
        ? getGroupStyle(getGroupName(projected.routine.name), Colors).color
        : Colors.sky;

    return (
      <TouchableOpacity
        key={item.dateString}
        style={[
          styles.weekCell,
          item.isToday && !isSelected && styles.weekCellToday,
          isSelected && styles.weekCellSelected,
        ]}
        onPress={() => {
          if (item.dateString !== selectedDate) {
            Haptics.selectionAsync().catch(() => {});
          }
          setSelectedDate(item.dateString);
        }}
        activeOpacity={0.75}
      >
        <Text
          style={[
            styles.weekDayLabel,
            item.isToday && styles.weekDayLabelToday,
            isSelected && styles.weekTextSelected,
          ]}
        >
          {item.weekdayShort.toUpperCase()}
        </Text>
        <Text
          style={[
            styles.weekNumLabel,
            item.isToday && styles.weekNumLabelToday,
            isSelected && styles.weekTextSelected,
          ]}
        >
          {item.dayNumber}
        </Text>

        <View style={styles.weekDotRow}>
          {hasLogs ? (
            dayLogs.slice(0, 2).map((log, idx) => {
              const grp = getGroupStyle(getGroupName(log.name), Colors);
              return (
                <View
                  key={idx}
                  style={[
                    styles.weekLogDot,
                    { backgroundColor: isSelected ? Colors.buttonText : grp.color },
                  ]}
                >
                  <Check
                    size={8}
                    color={isSelected ? Colors.primary : Colors.buttonText}
                    strokeWidth={3}
                  />
                </View>
              );
            })
          ) : projected ? (
            <View
              style={[
                styles.weekProjectedRing,
                {
                  borderColor: isSelected ? Colors.buttonText : projectedRingColor,
                  borderWidth: projected.kind === 'rest' ? 1.5 : 2,
                },
              ]}
            />
          ) : (
            <View style={styles.weekBlankSlot} />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <AmbientBackdrop />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(16, insets.top + 8),
            paddingBottom: 100 + insets.bottom,
          },
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {/* Top Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.dateTitleRow}>
              <BerzerkMark size={22} />
              <Text style={styles.wordmarkTitle}>BERZERK</Text>
              {activeDeload && isViewingToday ? (
                <Badge label="DELOAD" variant="warning" size="sm" />
              ) : null}
            </View>
            <Text style={styles.planSubtitle} numberOfLines={1}>
              {formatFriendlyDate(selectedDate).toUpperCase()} · {activePlan ? activePlan.name.toUpperCase() : 'NO ACTIVE PLAN'}
            </Text>
          </View>

          <View style={styles.headerIcons}>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => setReminderVisible(true)}
              activeOpacity={0.78}
            >
              <Bell size={18} color={reminderEnabled ? Colors.primary : Colors.textSecondary} />
              {reminderEnabled ? <View style={styles.bellActiveDot} /> : null}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => navigation.navigate('Settings')}
              activeOpacity={0.78}
              accessibilityRole="button"
              accessibilityLabel="Settings"
            >
              <Settings size={18} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Active In-Progress Workout Draft Banner */}
        {activeDraft ? (
          <View style={styles.resumeBanner}>
            <View style={{ flex: 1 }}>
              <View style={styles.resumeLabelRow}>
                <View style={styles.resumePulseDot} />
                <Text style={styles.resumeEyebrow}>WORKOUT IN PROGRESS</Text>
              </View>
              <Text style={styles.resumeTitle} numberOfLines={1}>
                {activeDraft.workoutName}
              </Text>
              <ElapsedClockText startedAtMs={activeDraft.startedAtMs} style={styles.resumeElapsed} />
            </View>
            <View style={styles.resumeActions}>
              <Button
                title="Resume"
                variant="primary"
                size="sm"
                icon={<Play size={13} color={Colors.buttonText} fill={Colors.buttonText} />}
                onPress={() => navigation.navigate('ActiveWorkout', { resumeDraft: true })}
              />
              <TouchableOpacity
                style={styles.resumeDiscardBtn}
                onPress={() => setDiscardDraftVisible(true)}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Discard in-progress workout"
              >
                <Trash2 size={15} color={Colors.danger} />
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* Week Navigation Bar + Date Strip */}
        <View style={styles.weekNavRow}>
          <TouchableOpacity style={styles.weekNavBtn} onPress={() => handleShiftWeek(-1)}>
            <ChevronLeft size={16} color={Colors.textSecondary} />
            <Text style={styles.weekNavText}>Prev week</Text>
          </TouchableOpacity>

          {!isViewingToday || weekOffset !== 0 ? (
            <TouchableOpacity style={styles.todayChip} onPress={handleJumpToday}>
              <Text style={styles.todayChipText}>Today</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={[styles.weekNavBtn, weekOffset >= 1 && { opacity: 0.35 }]}
            disabled={weekOffset >= 1}
            onPress={() => handleShiftWeek(1)}
          >
            <Text style={styles.weekNavText}>Next week</Text>
            <ChevronRight size={16} color={Colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.weekStrip}>
          <View
            style={styles.weekTrack}
            onLayout={(e) => setWeekTrackWidth(e.nativeEvent.layout.width)}
          >
            {weekSlotWidth > 0 && selectedDayIdx >= 0 ? (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.weekSlider,
                  {
                    width: Math.max(0, weekSlotWidth - 4),
                    transform: [{ translateX: Animated.add(weekSliderX, 2) }],
                  },
                ]}
              />
            ) : null}
            {weekDays.map(renderWeekDay)}
          </View>
        </View>

        <View style={styles.weekVolumeBar}>
          <Text style={styles.weekVolumeLabel}>
            {weekOffset === 0 ? 'THIS WEEK' : 'SELECTED WEEK'}
          </Text>
          <Text style={styles.weekVolumeValue}>
            {selectedWeekSessions} session{selectedWeekSessions === 1 ? '' : 's'} · {selectedWeekSets} set{selectedWeekSets === 1 ? '' : 's'}
          </Text>
        </View>

        {/* Selected Day Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>
            {isViewingToday
              ? hasCompletedToday
                ? 'Done today'
                : 'Next up'
              : isViewingPast
              ? `History · ${formatFriendlyDate(selectedDate)}`
              : `Scheduled · ${formatFriendlyDate(selectedDate)}`}
          </Text>
          {isViewingToday && cycle.length > 0 ? (
            <TouchableOpacity onPress={() => setPointerModalVisible(true)}>
              <Text style={styles.changeLink}>
                {hasActiveOverrides ? 'Shifted · Change' : 'Change'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {isViewingToday ? (
          hasCompletedToday ? (
            <View style={{ gap: 12 }}>
              {todayLogs.map((log) => {
                const grp = getGroupStyle(getGroupName(log.name), Colors);
                const setsCount =
                  log.totalSets > 0
                    ? log.totalSets
                    : (log.sets || []).filter((s) => s.isCompleted).length;
                return (
                  <View key={log.id} style={styles.completedTodayCard}>
                    <View style={styles.heroTopRow}>
                      <View style={styles.doneTodayPill}>
                        <Check size={12} color={Colors.success} strokeWidth={3} />
                        <Text style={styles.doneTodayText}>DONE TODAY</Text>
                      </View>
                      <Text style={styles.completedTodayMeta}>
                        {log.durationMinutes} min · {setsCount} set{setsCount === 1 ? '' : 's'}
                        {log.prCount > 0 ? ` · ${log.prCount} PR` : ''}
                      </Text>
                    </View>

                    <View style={styles.pastLogHeader}>
                      <View style={[styles.pastDot, { backgroundColor: grp.color }]} />
                      <Text style={styles.completedTodayTitle}>{log.name}</Text>
                    </View>

                    <Text style={styles.completedTodayNext}>
                      Tomorrow:{' '}
                      <Text
                        style={{
                          color:
                            projectedTomorrow?.kind === 'workout'
                              ? getGroupStyle(getGroupName(projectedTomorrow.routine.name), Colors).color
                              : Colors.sky,
                          fontWeight: '800',
                        }}
                      >
                        {projectedTomorrow?.kind === 'workout'
                          ? `${projectedTomorrow.routine.name} (${formatFriendlyDate(addDays(todayStr, 1))})`
                          : projectedTomorrow?.kind === 'rest'
                          ? `Rest Day (${formatFriendlyDate(addDays(todayStr, 1))})`
                          : 'Flexible rotation'}
                      </Text>
                    </Text>

                    <View style={styles.completedTodayActions}>
                      <Button
                        title="Edit / View Sets"
                        variant="secondary"
                        size="sm"
                        onPress={() =>
                          navigation.navigate('CalendarDay', {
                            dateString: todayStr,
                            editLogId: log.id,
                          })
                        }
                        style={{ flex: 1 }}
                      />
                      <TouchableOpacity
                        style={styles.deleteLogBtn}
                        onPress={() => setDeleteLogTarget(log)}
                        activeOpacity={0.75}
                        accessibilityRole="button"
                        accessibilityLabel="Delete logged workout"
                      >
                        <Trash2 size={16} color={Colors.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : !nextUp ? (
            <View style={styles.emptyPlanCard}>
              <Text style={styles.emptyPlanTitle}>Nothing scheduled for today</Text>
              <Text style={styles.emptyPlanSub}>
                No training plan is active yet. Import a `.plan.json` file to load your rotation.
              </Text>
              <Button
                title="Import a plan"
                variant="primary"
                size="md"
                icon={<Upload size={16} color={Colors.buttonText} />}
                onPress={() => navigation.navigate('PlanImport')}
                style={{ marginTop: 6 }}
              />
            </View>
          ) : nextUp.kind === 'rest' ? (
            <View style={styles.restHeroCard}>
              <View style={styles.heroTopRow}>
                <View style={styles.restBadgePill}>
                  <Moon size={14} color={Colors.accent} />
                  <Text style={styles.restBadgeText}>REST DAY</Text>
                </View>
                {todayLogs.length > 0 ? (
                  <View style={styles.doneTodayPill}>
                    <Check size={12} color={Colors.success} />
                    <Text style={styles.doneTodayText}>DONE TODAY</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.restHeroTitle}>Nothing scheduled for today</Text>
              <Text style={styles.restHeroSub}>
                {nextUp.nextWorkoutAfterRest
                  ? `Recovery day · Up next: ${nextUp.nextWorkoutAfterRest.name}`
                  : 'Recovery day — pick any workout below if you want to lift.'}
              </Text>
              <View style={styles.restActionsRow}>
                <Button
                  title="Skip rest"
                  variant="secondary"
                  size="sm"
                  icon={<SkipForward size={14} color={Colors.text} />}
                  onPress={handleSkipRest}
                />
              </View>
            </View>
          ) : (
            (() => {
              const routine = nextUp.routine;
              const grp = getGroupStyle(
                getGroupName(routine.name),
                Colors,
                undefined,
                routine.iconKey
              );
              const GroupIcon = grp.icon;
              const estMins = estimateRoutineMinutes(routine);
              return (
                <View style={[styles.heroCard, { borderLeftColor: grp.color || Colors.primary }]}>
                  <View style={styles.heroTopRow}>
                    <View style={[styles.heroPillDark, { borderColor: grp.color || Colors.accent }]}>
                      <Text style={[styles.heroPillDarkText, { color: grp.color || Colors.accent }]}>
                        {todayLogs.length > 0 ? 'DONE TODAY · NEXT UP' : 'NEXT UP'}
                      </Text>
                    </View>
                    <View style={styles.heroDurationBubble}>
                      <Text style={styles.heroDurationNum}>{estMins}</Text>
                      <Text style={styles.heroDurationUnit}>MIN</Text>
                    </View>
                  </View>

                  <View style={styles.heroBodyRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.heroRoutineName}>
                        {routine.name}
                      </Text>
                      <Text style={styles.heroMetaText}>
                        {routine.exercises?.length || 0} EXERCISES
                        {routine.description ? ` · ${routine.description.toUpperCase()}` : ''}
                      </Text>
                    </View>
                    <View style={styles.heroIconWrap}>
                      <GroupIcon size={26} color={grp.color || Colors.primary} strokeWidth={2.0} />
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.heroStartBtn}
                    onPress={() => navigation.navigate('ActiveWorkout', { routineId: routine.id })}
                    activeOpacity={0.85}
                  >
                    <Play size={14} color={Colors.heroCtaText} fill={Colors.heroCtaText} />
                    <Text style={styles.heroStartText}>START WORKOUT</Text>
                  </TouchableOpacity>
                </View>
              );
            })()
          )
        ) : isViewingPast ? (
          selectedDayLogs.length === 0 ? (
            <View style={styles.emptyPlanCard}>
              <Text style={styles.emptyPlanTitle}>Nothing logged on {formatFriendlyDate(selectedDate)}</Text>
              <Text style={styles.emptyPlanSub}>
                No workout was recorded on this day. Pick any workout in Your plan below to train today.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {selectedDayLogs.map((log) => {
                const grp = getGroupStyle(getGroupName(log.name), Colors);
                return (
                  <View key={log.id} style={[styles.pastLogCard, { borderLeftColor: grp.color || Colors.primary }]}>
                    <View style={styles.pastLogHeader}>
                      <View style={[styles.pastDot, { backgroundColor: grp.color }]} />
                      <Text style={styles.pastLogTitle}>{log.name}</Text>
                    </View>

                    <View style={styles.pastStatsRow}>
                      <View style={styles.pastStatPill}>
                        <Clock size={12} color={Colors.primary} />
                        <Text style={styles.pastStatText}>{log.durationMinutes} min</Text>
                      </View>
                      <View style={styles.pastStatPill}>
                        <Dumbbell size={12} color={Colors.primary} />
                        <Text style={styles.pastStatText}>{log.totalSets} sets</Text>
                      </View>
                      {log.prCount > 0 ? (
                        <View style={[styles.pastStatPill, { backgroundColor: Colors.goldGlow }]}>
                          <Award size={12} color={Colors.gold} />
                          <Text style={[styles.pastStatText, { color: Colors.gold }]}>
                            {log.prCount} PR
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.pastActionsRow}>
                      <Button
                        title="Edit"
                        variant="secondary"
                        size="sm"
                        onPress={() =>
                          navigation.navigate('CalendarDay', {
                            dateString: selectedDate,
                            editLogId: log.id,
                          })
                        }
                        style={{ flex: 1 }}
                      />
                      <Button
                        title="Do today"
                        variant="primary"
                        size="sm"
                        icon={<RotateCcw size={13} color={Colors.buttonText} />}
                        onPress={() =>
                          navigation.navigate(
                            'ActiveWorkout',
                            log.routineId ? { routineId: log.routineId } : { workoutLogId: log.id }
                          )
                        }
                        style={{ flex: 1 }}
                      />
                      <TouchableOpacity
                        style={styles.deleteLogBtn}
                        onPress={() => setDeleteLogTarget(log)}
                        activeOpacity={0.75}
                        accessibilityRole="button"
                        accessibilityLabel="Delete logged workout"
                      >
                        <Trash2 size={16} color={Colors.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )
        ) : projectedSelected?.kind === 'workout' ? (
          (() => {
            const routine = projectedSelected.routine;
            const grp = getGroupStyle(getGroupName(routine.name), Colors);
            const estMins = estimateRoutineMinutes(routine);
            const exList = routine.exercises || [];
            const visibleEx = exList.slice(0, 4);
            const remainingEx = Math.max(0, exList.length - visibleEx.length);

            return (
              <View style={[styles.heroCard, { borderLeftColor: grp.color || Colors.primary }]}>
                <View style={styles.heroTopRow}>
                  <View style={[styles.heroPillDark, { borderColor: grp.color || Colors.accent }]}>
                    <Text style={[styles.heroPillDarkText, { color: grp.color || Colors.accent }]}>
                      SCHEDULED · {formatFriendlyDate(selectedDate).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.heroDurationBubble}>
                    <Text style={styles.heroDurationNum}>{estMins}</Text>
                    <Text style={styles.heroDurationUnit}>MIN</Text>
                  </View>
                </View>

                <Text style={styles.heroRoutineName}>{routine.name}</Text>

                {visibleEx.length > 0 ? (
                  <View style={styles.projectedExList}>
                    {visibleEx.map((re, idx) => (
                      <View key={re.id || idx} style={styles.projectedExRow}>
                        <Text
                          style={styles.projectedExName}
                          numberOfLines={1}
                        >
                          {idx + 1}. {re.exercise?.name || re.exerciseId}
                        </Text>
                        <Text style={styles.projectedExMeta}>
                          {re.targetSets}×{re.targetRepsMin === re.targetRepsMax ? re.targetRepsMin : `${re.targetRepsMin}-${re.targetRepsMax}`}
                        </Text>
                      </View>
                    ))}
                    {remainingEx > 0 ? (
                      <Text style={styles.projectedMoreText}>
                        + {remainingEx} more exercise{remainingEx > 1 ? 's' : ''}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })()
        ) : projectedSelected?.kind === 'rest' ? (
          <View style={styles.restHeroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.restBadgePill}>
                <Moon size={14} color={Colors.accent} />
                <Text style={styles.restBadgeText}>SCHEDULED REST DAY</Text>
              </View>
            </View>
            <Text style={styles.restHeroTitle}>Rest &amp; Recovery</Text>
            <Text style={styles.restHeroSub}>
              Scheduled recovery day in your rotation on {formatFriendlyDate(selectedDate)}.
            </Text>
          </View>
        ) : (
          <View style={styles.emptyPlanCard}>
            <Text style={styles.emptyPlanTitle}>Nothing scheduled for {formatFriendlyDate(selectedDate)}</Text>
            <Text style={styles.emptyPlanSub}>
              {activePlan
                ? `This date falls outside ${activePlan.name}'s active window.`
                : 'Import a .plan.json file to populate your upcoming workout schedule.'}
            </Text>
            {!activePlan ? (
              <Button
                title="Import a plan"
                variant="primary"
                size="sm"
                icon={<Upload size={14} color={Colors.buttonText} />}
                onPress={() => navigation.navigate('PlanImport')}
                style={{ marginTop: 4 }}
              />
            ) : null}
          </View>
        )}

        {/* Your Plan Section */}
        {routines.length > 0 ? (
          <>
            <View style={[styles.sectionHeaderRow, { marginTop: 22 }]}>
              <Text style={styles.sectionTitle}>Your plan</Text>
              <TouchableOpacity onPress={() => navigation.navigate('WorkoutsLibrary')}>
                <Text style={styles.changeLink}>Manage</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {groupChips.map((chip) => {
                const active = activeChip === chip;
                return (
                  <TouchableOpacity
                    key={chip}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setSelectedChip(chip)}
                  >
                    {active ? <Check size={12} color={Colors.background} strokeWidth={3} /> : null}
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {chip}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.planCardsList}>
              {filteredRoutines.map((routine) => {
                const grp = getGroupStyle(
                  getGroupName(routine.name),
                  Colors,
                  undefined,
                  routine.iconKey
                );
                const GroupIcon = grp.icon;
                const estMins = estimateRoutineMinutes(routine);
                const effectiveNextUpId =
                  hasCompletedToday && hasWeeklySchedule(weeklySchedule)
                    ? projectedTomorrow?.kind === 'workout'
                      ? projectedTomorrow.routine.id
                      : null
                    : nextUpRoutineId;
                const isNext = routine.id === effectiveNextUpId;
                const weekdayTags = routineWeekdaysMap.get(routine.id) || [];

                return (
                  <TouchableOpacity
                    key={routine.id}
                    style={[styles.planCard, { borderLeftColor: grp.color || Colors.primary }]}
                    onPress={() => setPreviewRoutine(routine)}
                    activeOpacity={0.82}
                  >
                    <View style={styles.planCardLeftIcon}>
                      <GroupIcon size={22} color={grp.color || Colors.primary} strokeWidth={2.0} />
                    </View>

                    <View style={styles.planCardBody}>
                      <View style={styles.planCardTitleRow}>
                        <Text
                          style={styles.planCardName}
                          numberOfLines={1}
                        >
                          {routine.name}
                        </Text>
                        {weekdayTags.length > 0 ? (
                          <View style={styles.weekdayTag}>
                            <Text style={styles.weekdayTagText}>
                              {weekdayTags.join(' · ')}
                            </Text>
                          </View>
                        ) : null}
                        {isNext ? (
                          <View style={styles.nextUpTag}>
                            <Text style={styles.nextUpTagText}>NEXT UP</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text
                        style={styles.planCardMeta}
                        numberOfLines={1}
                      >
                        {routine.exercises?.length || 0} EXERCISES · {estMins} MIN
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.planEditBtn}
                      onPress={() => navigation.navigate('RoutineEditor', { routineId: routine.id })}
                    >
                      <Edit3 size={14} color={Colors.textSecondary} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        ) : null}
      </ScrollView>

      <DailyReminderModal
        visible={reminderVisible}
        onClose={() => setReminderVisible(false)}
        onSettingsChanged={(val) => setReminderEnabled(val)}
      />

      <Modal
        visible={pointerModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPointerModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>ADJUST SCHEDULE</Text>
              <TouchableOpacity onPress={() => setPointerModalVisible(false)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Smart Schedule Shift Block */}
            <View style={styles.shiftBox}>
              <View style={styles.shiftBoxHeader}>
                <Text style={styles.shiftEyebrow}>SHIFT THIS WEEK</Text>
                {hasActiveOverrides ? (
                  <TouchableOpacity style={styles.resetInlineBtn} onPress={handleResetSchedule}>
                    <RotateCcw size={11} color={Colors.primary} />
                    <Text style={styles.resetInlineText}>Reset</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              <View style={styles.shiftBtnsRow}>
                <Button
                  title="Pull -1 Day"
                  variant="secondary"
                  size="sm"
                  icon={<ArrowLeft size={13} color={Colors.text} />}
                  onPress={() => handleShiftSchedule('pull')}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Push +1 Day"
                  variant="primary"
                  size="sm"
                  icon={<ArrowRight size={13} color={Colors.buttonText} />}
                  onPress={() => handleShiftSchedule('push')}
                  style={{ flex: 1 }}
                />
              </View>
              {pushPreview ? (
                <Text style={styles.shiftHintText} numberOfLines={2}>
                  Push +1: {pushPreview.summary}
                </Text>
              ) : null}
              {pullPreview ? (
                <Text style={styles.shiftHintText} numberOfLines={2}>
                  Pull -1: {pullPreview.summary}
                </Text>
              ) : null}
            </View>

            <Text style={styles.shiftSectionLabel}>OR PICK TODAY&apos;S WORKOUT</Text>
            <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={{ gap: 8 }}>
              {cycle.map((slot, idx) => {
                const isCurrent = nextUp?.pointer === idx;
                const label = slot === 'rest' ? 'Rest Day' : routineNameMap.get(slot) || slot;
                return (
                  <TouchableOpacity
                    key={`${slot}_${idx}`}
                    style={[styles.pointerRow, isCurrent && styles.pointerRowActive]}
                    onPress={() => handlePickCyclePointer(idx)}
                  >
                    <Text style={styles.pointerIdx}>{idx + 1}</Text>
                    <Text style={styles.pointerLabel}>{label}</Text>
                    {isCurrent ? <Badge label="CURRENT" variant="primary" size="sm" /> : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={previewRoutine !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPreviewRoutine(null)}
      >
        <View style={styles.bottomOverlay}>
          <View style={[styles.previewSheet, { paddingBottom: Math.max(24, insets.bottom + 12) }]}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.previewTitle}>{previewRoutine?.name}</Text>
                <Text style={styles.previewSub}>
                  {previewRoutine?.exercises?.length || 0} exercises · ~
                  {previewRoutine ? estimateRoutineMinutes(previewRoutine) : 45} mins
                </Text>
              </View>
              <TouchableOpacity onPress={() => setPreviewRoutine(null)}>
                <X size={22} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }}>
              {(previewRoutine?.exercises || []).map((re, idx) => (
                <View key={idx} style={styles.previewExRow}>
                  <Text style={styles.previewExNum}>{idx + 1}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.previewExName}>{re.exercise?.name || 'Exercise'}</Text>
                    <Text style={styles.previewExMeta}>
                      {re.targetSets} working sets · {re.targetRepsMin}-{re.targetRepsMax} reps · rest{' '}
                      {re.restSeconds}s
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>

            <View style={styles.previewActions}>
              <Button
                title="Edit"
                variant="secondary"
                size="md"
                onPress={() => {
                  const id = previewRoutine?.id;
                  setPreviewRoutine(null);
                  if (id) navigation.navigate('RoutineEditor', { routineId: id });
                }}
              />
              <Button
                title="Start Workout"
                variant="primary"
                size="md"
                icon={<ChevronRight size={16} color={Colors.buttonText} />}
                onPress={() => {
                  const id = previewRoutine?.id;
                  setPreviewRoutine(null);
                  if (id) navigation.navigate('ActiveWorkout', { routineId: id });
                }}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={deleteLogTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteLogTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete Workout?</Text>
            <Text style={styles.deleteModalBody}>
              This removes {deleteLogTarget?.name || 'this workout'}, clears today’s completion so
              you can start again, and recalculates your PRs.
            </Text>
            <View style={styles.modalActionsRow}>
              <Button
                title="Cancel"
                variant="secondary"
                size="md"
                onPress={() => setDeleteLogTarget(null)}
                style={{ flex: 1 }}
              />
              <Button
                title="Delete"
                variant="danger"
                size="md"
                onPress={handleConfirmDeleteLog}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
      {/* Discard Active Workout Draft Modal */}
      <Modal
        visible={discardDraftVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDiscardDraftVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Discard In-Progress Workout?</Text>
            <Text style={styles.deleteModalBody}>
              This clears your unsaved sets and elapsed timer for{' '}
              {activeDraft?.workoutName || 'this workout'}. Completed history is untouched.
            </Text>
            <View style={styles.modalActionsRow}>
              <Button
                title="Keep"
                variant="secondary"
                size="md"
                onPress={() => setDiscardDraftVisible(false)}
                style={{ flex: 1 }}
              />
              <Button
                title="Discard"
                variant="danger"
                size="md"
                onPress={handleDiscardActiveDraft}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const createStyles = (Colors: ThemeColors, isLight: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: Colors.background,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 20,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
    },
    dateTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    wordmarkTitle: {
      fontFamily: FontFamily.wordmark,
      fontSize: 22,
      color: Colors.text,
      letterSpacing: 1.2,
    },
    dateTitle: {
      fontFamily: FontFamily.displayExtraBold,
      fontSize: 22,
      color: Colors.text,
    },
    planSubtitle: {
      fontFamily: FontFamily.monoMedium,
      fontSize: 10,
      color: Colors.textMuted,
      letterSpacing: 0.8,
      marginTop: 3,
    },
    headerIconsCluster: {
      padding: 4,
    },
    headerIcons: {
      flexDirection: 'row',
      gap: 6,
    },
    iconBtn: {
      width: 38,
      height: 38,
      borderRadius: 6,
      backgroundColor: Colors.card,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
  bellActiveDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  weekNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  weekNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  weekNavText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  todayChip: {
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    borderRadius: 4,
    paddingVertical: 3,
    paddingHorizontal: 10,
  },
  todayChipText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: Colors.primary,
  },
  weekStrip: {
    padding: 5,
    marginBottom: 10,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 6,
    overflow: 'hidden',
  },
  weekTrack: {
    flexDirection: 'row',
    position: 'relative',
  },
  weekSlider: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 4,
    backgroundColor: Colors.buttonBg,
  },
  weekVolumeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 16,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 6,
  },
  weekVolumeLabel: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
  },
  weekVolumeValue: {
    fontFamily: FontFamily.monoBold,
    fontSize: 13,
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },
  weekCell: {
    flex: 1,
    backgroundColor: 'transparent',
    borderRadius: 4,
    paddingVertical: 7,
    marginHorizontal: 2,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 3,
    zIndex: 1,
  },
  weekCellToday: {
    borderColor: Colors.primaryBorder,
    backgroundColor: Colors.primarySoft,
  },
  weekCellSelected: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 1,
  },
  weekDayLabel: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 9.5,
    letterSpacing: 0.5,
    color: Colors.textMuted,
  },
  weekDayLabelToday: {
    color: Colors.primary,
  },
  weekNumLabel: {
    fontFamily: FontFamily.monoBold,
    fontSize: 13,
    color: Colors.text,
    fontVariant: ['tabular-nums'],
  },
  weekNumLabelToday: {
    color: Colors.primary,
  },
  weekTextSelected: {
    color: Colors.buttonText,
  },
  weekDotRow: {
    flexDirection: 'row',
    height: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  weekLogDot: {
    width: 8,
    height: 8,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekProjectedRing: {
    width: 6,
    height: 6,
    borderRadius: 1,
    backgroundColor: 'transparent',
  },
  weekNextMarker: {
    width: 6,
    height: 6,
    borderRadius: 1,
    backgroundColor: Colors.primary,
  },
  weekBlankSlot: {
    width: 6,
    height: 6,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: FontFamily.displayBold,
    fontSize: 14,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: Colors.text,
  },
  changeLink: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: Colors.accent,
  },
  emptyPlanCard: {
    backgroundColor: Colors.card,
    borderRadius: 6,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'flex-start',
    gap: 8,
  },
  emptyPlanTitle: {
    fontFamily: FontFamily.displayBold,
    fontSize: 17,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: Colors.text,
  },
  emptyPlanSub: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  restHeroCard: {
    backgroundColor: Colors.card,
    borderRadius: 6,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderLeftWidth: 5,
    borderLeftColor: Colors.accent,
    gap: 8,
  },
  restBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.accentSoft,
    borderWidth: 1,
    borderColor: Colors.accent,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 3,
  },
  restBadgeText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: Colors.accent,
  },
  doneTodayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.successGlow,
    borderWidth: 1,
    borderColor: Colors.success,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 3,
  },
  doneTodayText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: Colors.success,
  },
  restHeroTitle: {
    fontFamily: FontFamily.displayExtraBold,
    fontSize: 19,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: Colors.text,
  },
  restHeroSub: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  restActionsRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  pastLogCard: {
    backgroundColor: Colors.card,
    borderRadius: 6,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
    gap: 12,
  },
  pastLogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pastDot: {
    width: 7,
    height: 7,
    borderRadius: 1,
  },
  pastLogTitle: {
    fontFamily: FontFamily.displayBold,
    fontSize: 17,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: Colors.text,
  },
  pastStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pastStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 3,
  },
  pastStatText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  pastActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  completedTodayCard: {
    backgroundColor: Colors.card,
    borderRadius: 6,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderLeftWidth: 5,
    borderLeftColor: Colors.success,
    gap: 10,
  },
  completedTodayMeta: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  completedTodayTitle: {
    fontFamily: FontFamily.displayExtraBold,
    fontSize: 20,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: Colors.text,
  },
  completedTodayNext: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  projectedExList: {
    backgroundColor: Colors.cardElevated,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 10,
    gap: 6,
  },
  projectedExRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  projectedExName: {
    flex: 1,
    fontFamily: FontFamily.bodySemiBold,
    fontSize: 13,
    color: Colors.text,
  },
  projectedExMeta: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  projectedMoreText: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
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
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroPillDark: {
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 3,
  },
  heroPillDarkText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    letterSpacing: 0.9,
    color: Colors.accent,
  },
  heroDurationBubble: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  heroDurationNum: {
    fontFamily: FontFamily.monoBold,
    fontSize: 13,
    color: Colors.text,
    fontVariant: ['tabular-nums'],
  },
  heroDurationUnit: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 9,
    color: Colors.textMuted,
  },
  heroBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroRoutineName: {
    fontFamily: FontFamily.displayExtraBold,
    fontSize: 22,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: Colors.text,
  },
  heroMetaText: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    color: Colors.textSecondary,
    letterSpacing: 0.4,
    marginTop: 4,
  },
  heroIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.heroCtaBg,
    borderRadius: 4,
    paddingVertical: 13,
  },
  heroStartText: {
    fontFamily: FontFamily.displayBold,
    fontSize: 14,
    letterSpacing: 1.1,
    color: Colors.heroCtaText,
  },
  chipsRow: {
    gap: 6,
    paddingBottom: 12,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 4,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  filterChipActive: {
    backgroundColor: Colors.text,
    borderColor: Colors.text,
    borderWidth: 1,
  },
  filterChipText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
  },
  filterChipTextActive: {
    color: Colors.background,
  },
  planCardsList: {
    gap: 10,
  },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
    borderRadius: 6,
    padding: 13,
    gap: 12,
  },
  planCardLeftIcon: {
    width: 40,
    height: 40,
    borderRadius: 4,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planCardBody: {
    flex: 1,
  },
  planCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  planCardName: {
    fontFamily: FontFamily.displayBold,
    fontSize: 16,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: Colors.text,
    flexShrink: 1,
  },
  nextUpTag: {
    backgroundColor: Colors.gold,
    borderRadius: 3,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  nextUpTagText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 9,
    letterSpacing: 0.7,
    color: '#0A0D13',
  },
  weekdayTag: {
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 3,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  weekdayTagText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 9,
    color: Colors.textSecondary,
  },
  completedTodayActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  deleteLogBtn: {
    width: 36,
    height: 36,
    borderRadius: 4,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteModalBody: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  planCardMeta: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 10,
    letterSpacing: 0.5,
    color: Colors.textSecondary,
    marginTop: 3,
  },
  planEditBtn: {
    width: 34,
    height: 34,
    borderRadius: 4,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shiftBox: {
    backgroundColor: Colors.cardElevated,
    borderRadius: 6,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 8,
  },
  shiftBoxHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  shiftEyebrow: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.textSecondary,
    letterSpacing: 0.8,
  },
  resetInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: Colors.primarySoft,
  },
  resetInlineText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  shiftBtnsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  shiftHintText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  shiftSectionLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.textMuted,
    letterSpacing: 0.8,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.card,
    borderRadius: 6,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: Colors.text,
  },
  pointerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.cardElevated,
    padding: 12,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  pointerRowActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primarySoft,
  },
  pointerIdx: {
    width: 22,
    fontSize: 12,
    fontWeight: '900',
    color: Colors.textMuted,
    textAlign: 'center',
  },
  pointerLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  bottomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    justifyContent: 'flex-end',
  },
  previewSheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 14,
  },
  previewTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: Colors.text,
  },
  previewSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  previewExRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.cardElevated,
    padding: 10,
    borderRadius: 10,
  },
  previewExNum: {
    width: 20,
    fontSize: 12,
    fontWeight: '900',
    color: Colors.primary,
    textAlign: 'center',
  },
  previewExName: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
  },
  previewExMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  previewActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  resumeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
    borderRadius: 6,
    padding: 14,
    overflow: 'hidden',
    marginBottom: 14,
  },
  resumeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  resumePulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  resumeEyebrow: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.primary,
    letterSpacing: 0.7,
  },
  resumeTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: Colors.text,
  },
  resumeElapsed: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  resumeActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resumeDiscardBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 69, 58, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 69, 58, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
