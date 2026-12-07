import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  RefreshControl,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bell,
  Calendar as CalendarIcon,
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
  Zap,
  Dumbbell,
  Award,
  RotateCcw,
} from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { DailyReminderModal } from '../components/DailyReminderModal';
import { CycleRepository, NextUpResult } from '../database/repositories/cycleRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { PlanRepository } from '../database/repositories/planRepository';
import { getNotificationSettings } from '../utils/notifications';
import {
  addDays,
  formatFriendlyDate,
  getTodayDateString,
  getWeekDates,
  toLocalDateString,
  WeekDayItem,
} from '../utils/dateUtils';
import { estimateRoutineMinutes } from '../utils/restRules';
import { formatVolume } from '../utils/prCalculator';
import { getGroupName, getGroupStyle } from '../utils/workoutGroups';
import { DeloadWindow, PlanMeta, Routine, WorkoutLog } from '../types';

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const todayStr = getTodayDateString();

  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const [activePlan, setActivePlan] = useState<PlanMeta | null>(null);
  const [nextUp, setNextUp] = useState<NextUpResult>(null);
  const [cycle, setCycle] = useState<string[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [weekLogsByDate, setWeekLogsByDate] = useState<Map<string, WorkoutLog[]>>(new Map());
  const [activeDeload, setActiveDeload] = useState<DeloadWindow | null>(null);
  const [selectedChip, setSelectedChip] = useState<string>('All');
  const [refreshing, setRefreshing] = useState(false);

  // Modals
  const [reminderVisible, setReminderVisible] = useState(false);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [pointerModalVisible, setPointerModalVisible] = useState(false);
  const [previewRoutine, setPreviewRoutine] = useState<Routine | null>(null);

  const weekDays = getWeekDates(addDays(todayStr, weekOffset * 7));

  const loadData = async (offset = weekOffset) => {
    const targetWeek = getWeekDates(addDays(todayStr, offset * 7));
    const [plan, next, cyc, ordered, deload, notifSettings, logs] = await Promise.all([
      PlanRepository.getActivePlan(),
      CycleRepository.getNextUp(),
      CycleRepository.getCycle(),
      CycleRepository.getOrderedCycleRoutines(),
      CycleRepository.getActiveDeload(todayStr),
      getNotificationSettings(),
      WorkoutLogRepository.getLogsBetween(targetWeek[0].dateString, targetWeek[6].dateString),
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
    setRoutines(ordered);
    setActiveDeload(deload);
    setReminderEnabled(notifSettings.enabled);
    setWeekLogsByDate(map);
  };

  useFocusEffect(
    useCallback(() => {
      loadData(weekOffset);
    }, [weekOffset])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData(weekOffset);
    setRefreshing(false);
  };

  const handleShiftWeek = (delta: number) => {
    const nextOffset = weekOffset + delta;
    setWeekOffset(nextOffset);
    const nextWeek = getWeekDates(addDays(todayStr, nextOffset * 7));
    setSelectedDate(nextOffset === 0 ? todayStr : nextWeek[0].dateString);
  };

  const handleJumpToday = () => {
    setWeekOffset(0);
    setSelectedDate(todayStr);
  };

  const handleSkipRest = async () => {
    await CycleRepository.skipRest();
    await loadData(weekOffset);
  };

  const handlePickCyclePointer = async (index: number) => {
    await CycleRepository.setPointer(index);
    setPointerModalVisible(false);
    await loadData(weekOffset);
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

  const todayLogs = weekLogsByDate.get(todayStr) || [];
  const selectedDayLogs = weekLogsByDate.get(selectedDate) || [];
  const isViewingToday = selectedDate === todayStr;
  const isViewingPast = selectedDate < todayStr;
  const nextUpRoutineId = nextUp?.kind === 'workout' ? nextUp.routine.id : null;
  const routineNameMap = new Map(routines.map((r) => [r.id, r.name]));

  let selectedWeekVolume = 0;
  for (const dayLogs of weekLogsByDate.values()) {
    for (const log of dayLogs) {
      selectedWeekVolume += log.totalVolume || 0;
    }
  }

  const renderWeekDay = (item: WeekDayItem) => {
    const dayLogs = weekLogsByDate.get(item.dateString) || [];
    const hasLogs = dayLogs.length > 0;
    const isSelected = item.dateString === selectedDate;

    return (
      <TouchableOpacity
        key={item.dateString}
        style={[
          styles.weekCell,
          item.isToday && styles.weekCellToday,
          isSelected && styles.weekCellSelected,
        ]}
        onPress={() => setSelectedDate(item.dateString)}
        activeOpacity={0.75}
      >
        <Text
          style={[
            styles.weekDayLabel,
            item.isToday && styles.weekDayLabelToday,
            isSelected && styles.weekTextSelected,
          ]}
        >
          {item.weekdayShort}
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
              const grp = getGroupStyle(getGroupName(log.name));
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
          ) : item.isToday ? (
            <View
              style={[
                styles.weekNextMarker,
                isSelected && { backgroundColor: Colors.buttonText },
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
              <Text style={styles.dateTitle}>{formatFriendlyDate(selectedDate)}</Text>
              {activeDeload && isViewingToday ? (
                <Badge label="DELOAD" variant="warning" size="sm" />
              ) : null}
            </View>
            <Text style={styles.planSubtitle}>
              {activePlan ? activePlan.name : 'No active plan'}
            </Text>
          </View>

          <View style={styles.headerIcons}>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => setReminderVisible(true)}
              activeOpacity={0.75}
            >
              <Bell size={19} color={reminderEnabled ? Colors.primary : Colors.textSecondary} />
              {reminderEnabled ? <View style={styles.bellActiveDot} /> : null}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => navigation.navigate('Calendar')}
              activeOpacity={0.75}
            >
              <CalendarIcon size={19} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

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

        <View style={styles.weekStrip}>{weekDays.map(renderWeekDay)}</View>

        <View style={styles.weekVolumeBar}>
          <Text style={styles.weekVolumeLabel}>
            {weekOffset === 0 ? 'This week total volume' : 'Selected week total volume'}
          </Text>
          <Text style={styles.weekVolumeValue}>{formatVolume(selectedWeekVolume)}</Text>
        </View>

        {/* Selected Day Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>
            {isViewingToday
              ? 'Next up'
              : isViewingPast
              ? `History · ${formatFriendlyDate(selectedDate)}`
              : formatFriendlyDate(selectedDate)}
          </Text>
          {isViewingToday && cycle.length > 0 ? (
            <TouchableOpacity onPress={() => setPointerModalVisible(true)}>
              <Text style={styles.changeLink}>Change</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {isViewingToday ? (
          !nextUp ? (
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
                    <Text style={styles.doneTodayText}>Done today</Text>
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
              const grp = getGroupStyle(getGroupName(routine.name));
              const GroupIcon = grp.icon;
              const estMins = estimateRoutineMinutes(routine);
              return (
                <View style={[styles.heroCard, { backgroundColor: grp.color }]}>
                  <View style={styles.heroTopRow}>
                    <View style={styles.heroPillDark}>
                      <Text style={styles.heroPillDarkText}>
                        {todayLogs.length > 0 ? 'Done today ✓ · Next up' : 'Next up'}
                      </Text>
                    </View>
                    <View style={styles.heroDurationBubble}>
                      <Text style={styles.heroDurationNum}>{estMins}</Text>
                      <Text style={styles.heroDurationUnit}>mins</Text>
                    </View>
                  </View>

                  <View style={styles.heroBodyRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.heroRoutineName}>{routine.name}</Text>
                      <Text style={styles.heroMetaText}>
                        {routine.exercises?.length || 0} exercises
                        {routine.description ? ` · ${routine.description}` : ''}
                      </Text>
                    </View>
                    <View style={styles.heroIconWrap}>
                      <GroupIcon size={34} color={Colors.buttonText} strokeWidth={2.2} />
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.heroStartBtn}
                    onPress={() => navigation.navigate('ActiveWorkout', { routineId: routine.id })}
                    activeOpacity={0.85}
                  >
                    <Play size={16} color={Colors.text} fill={Colors.text} />
                    <Text style={styles.heroStartText}>Start Workout</Text>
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
                const grp = getGroupStyle(getGroupName(log.name));
                return (
                  <View key={log.id} style={styles.pastLogCard}>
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
                        <Zap size={12} color={Colors.primary} />
                        <Text style={styles.pastStatText}>{Math.round(log.totalVolume)} kg</Text>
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
                        title="View sets"
                        variant="secondary"
                        size="sm"
                        onPress={() => navigation.navigate('CalendarDay', { dateString: selectedDate })}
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
                    </View>
                  </View>
                );
              })}
            </View>
          )
        ) : (
          <View style={styles.emptyPlanCard}>
            <Text style={styles.emptyPlanTitle}>Nothing scheduled for {formatFriendlyDate(selectedDate)}</Text>
            <Text style={styles.emptyPlanSub}>
              Your plan runs on a flexible rotation — workouts aren't locked to future calendar dates.
            </Text>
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
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {chip}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.planCardsList}>
              {filteredRoutines.map((routine) => {
                const grp = getGroupStyle(getGroupName(routine.name));
                const GroupIcon = grp.icon;
                const estMins = estimateRoutineMinutes(routine);
                const isNext = routine.id === nextUpRoutineId;

                return (
                  <TouchableOpacity
                    key={routine.id}
                    style={[styles.planCard, { backgroundColor: grp.color }]}
                    onPress={() => setPreviewRoutine(routine)}
                    activeOpacity={0.85}
                  >
                    <View style={styles.planCardLeftIcon}>
                      <GroupIcon size={28} color={Colors.buttonText} strokeWidth={2.2} />
                    </View>

                    <View style={styles.planCardBody}>
                      <View style={styles.planCardTitleRow}>
                        <Text style={styles.planCardName} numberOfLines={1}>
                          {routine.name}
                        </Text>
                        {isNext ? (
                          <View style={styles.nextUpTag}>
                            <Text style={styles.nextUpTagText}>NEXT UP</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.planCardMeta} numberOfLines={1}>
                        {routine.exercises?.length || 0} exercises · {estMins} mins
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.planEditBtn}
                      onPress={() => navigation.navigate('RoutineEditor', { routineId: routine.id })}
                    >
                      <Edit3 size={15} color={Colors.buttonText} />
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
              <Text style={styles.modalTitle}>SET NEXT UP</Text>
              <TouchableOpacity onPress={() => setPointerModalVisible(false)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 8 }}>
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
    </View>
  );
};

const styles = StyleSheet.create({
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
  dateTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: Colors.text,
  },
  planSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  headerIcons: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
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
    borderRadius: 12,
    paddingVertical: 3,
    paddingHorizontal: 10,
  },
  todayChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  weekStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 10,
  },
  weekVolumeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 14,
    marginBottom: 18,
  },
  weekVolumeLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  weekVolumeValue: {
    fontSize: 13,
    fontWeight: '900',
    color: Colors.primary,
  },
  weekCell: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.cardBorder,
    gap: 4,
  },
  weekCellToday: {
    borderColor: Colors.primary,
    backgroundColor: Colors.cardElevated,
  },
  weekCellSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  weekDayLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  weekDayLabelToday: {
    color: Colors.primary,
  },
  weekNumLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
  },
  weekNumLabelToday: {
    color: Colors.primary,
  },
  weekTextSelected: {
    color: Colors.buttonText,
  },
  weekDotRow: {
    flexDirection: 'row',
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  weekLogDot: {
    width: 13,
    height: 13,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekNextMarker: {
    width: 6,
    height: 6,
    borderRadius: 3,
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
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
  },
  changeLink: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  emptyPlanCard: {
    backgroundColor: Colors.card,
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'flex-start',
    gap: 8,
  },
  emptyPlanTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
  },
  emptyPlanSub: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  restHeroCard: {
    backgroundColor: Colors.card,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 8,
  },
  restBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.accentSoft,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  restBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.accent,
  },
  doneTodayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.successGlow,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  doneTodayText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.success,
  },
  restHeroTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: Colors.text,
  },
  restHeroSub: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  restActionsRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  pastLogCard: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 12,
  },
  pastLogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pastDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  pastLogTitle: {
    fontSize: 17,
    fontWeight: '900',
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
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  pastStatText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  pastActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  heroCard: {
    borderRadius: 24,
    padding: 18,
    gap: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroPillDark: {
    backgroundColor: 'rgba(14, 15, 18, 0.14)',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  heroPillDarkText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.buttonText,
  },
  heroDurationBubble: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroDurationNum: {
    fontSize: 13,
    fontWeight: '900',
    color: Colors.buttonText,
    lineHeight: 15,
  },
  heroDurationUnit: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.buttonText,
    lineHeight: 10,
  },
  heroBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroRoutineName: {
    fontSize: 24,
    fontWeight: '900',
    color: Colors.buttonText,
  },
  heroMetaText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(14, 15, 18, 0.72)',
    marginTop: 3,
  },
  heroIconWrap: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: 'rgba(14, 15, 18, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.background,
    borderRadius: 14,
    paddingVertical: 13,
  },
  heroStartText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
  },
  chipsRow: {
    gap: 8,
    paddingBottom: 14,
  },
  filterChip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  filterChipActive: {
    backgroundColor: Colors.text,
    borderColor: Colors.text,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  filterChipTextActive: {
    color: Colors.background,
  },
  planCardsList: {
    gap: 12,
  },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  planCardLeftIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(14, 15, 18, 0.1)',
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
    fontSize: 18,
    fontWeight: '900',
    color: Colors.buttonText,
    flexShrink: 1,
  },
  nextUpTag: {
    backgroundColor: Colors.background,
    borderRadius: 8,
    paddingVertical: 2,
    paddingHorizontal: 7,
  },
  nextUpTagText: {
    fontSize: 9,
    fontWeight: '900',
    color: Colors.primary,
  },
  planCardMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(14, 15, 18, 0.72)',
    marginTop: 2,
  },
  planEditBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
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
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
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
    borderRadius: 12,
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
});
