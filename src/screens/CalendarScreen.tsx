import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  AppState,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Zap,
  Dumbbell,
  Award,
  Moon,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  CalendarClock,
  X,
} from 'lucide-react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { CycleRepository } from '../database/repositories/cycleRepository';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { PlanRepository } from '../database/repositories/planRepository';
import { syncBerzerkWidgets } from '../widgets/syncWidgets';
import {
  formatDate,
  formatFriendlyDate,
  generateMonthGrid,
  getTodayDateString,
  toLocalDateString,
} from '../utils/dateUtils';
import { estimateRoutineMinutes } from '../utils/restRules';
import { getGroupName, getGroupStyle } from '../utils/workoutGroups';
import {
  DateOverrides,
  getProjectionAnchorDate,
  projectScheduleForDate,
  ShiftScheduleResult,
} from '../utils/scheduleProjection';
import { WeeklySchedule } from '../plan/planTypes';
import { PlanMeta, Routine, WorkoutLog } from '../types';

export const CalendarScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [todayStr, setTodayStr] = useState(() => getTodayDateString());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateString());
  const [logsByDate, setLogsByDate] = useState<Map<string, WorkoutLog[]>>(new Map());
  const [cycle, setCycle] = useState<string[]>([]);
  const [cyclePointer, setCyclePointer] = useState(0);
  const [weeklySchedule, setWeeklySchedule] = useState<WeeklySchedule | null>(null);
  const [dateOverrides, setDateOverrides] = useState<DateOverrides>({});
  const [hasActiveOverrides, setHasActiveOverrides] = useState(false);
  const [pushPreview, setPushPreview] = useState<ShiftScheduleResult | null>(null);
  const [pullPreview, setPullPreview] = useState<ShiftScheduleResult | null>(null);
  const [shiftModalVisible, setShiftModalVisible] = useState(false);
  const [routineMap, setRoutineMap] = useState<Map<string, Routine>>(new Map());
  const [activePlan, setActivePlan] = useState<PlanMeta | null>(null);

  const loadData = useCallback(async () => {
    const freshToday = getTodayDateString();
    setTodayStr((prev) => {
      if (prev !== freshToday) {
        setSelectedDate((sel) => (sel === prev ? freshToday : sel));
      }
      return freshToday;
    });

    const [
      allLogs,
      cyc,
      ptr,
      ws,
      overrides,
      activeOverrides,
      activeRoutines,
      plan,
      pushPrev,
      pullPrev,
    ] = await Promise.all([
      WorkoutLogRepository.getAll(),
      CycleRepository.getCycle(),
      CycleRepository.getPointer(),
      CycleRepository.getWeeklySchedule(),
      CycleRepository.getDateOverrides(),
      CycleRepository.hasActiveDateOverrides(),
      RoutineRepository.getAll(false),
      PlanRepository.getActivePlan(),
      CycleRepository.previewScheduleShift('push'),
      CycleRepository.previewScheduleShift('pull'),
    ]);
    const map = new Map<string, WorkoutLog[]>();
    for (const log of allLogs) {
      const ds = toLocalDateString(new Date(log.startTime));
      const arr = map.get(ds) || [];
      arr.push(log);
      map.set(ds, arr);
    }
    setLogsByDate(map);
    setCycle(cyc);
    setCyclePointer(ptr);
    setWeeklySchedule(ws);
    setDateOverrides(overrides);
    setHasActiveOverrides(activeOverrides);
    setPushPreview(pushPrev);
    setPullPreview(pullPrev);
    setRoutineMap(new Map(activeRoutines.map((r) => [r.id, r])));
    setActivePlan(plan);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData, currentYear, currentMonth])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && navigation.isFocused()) {
        loadData();
      }
    });
    return () => sub.remove();
  }, [navigation, loadData]);

  const handleShiftSchedule = async (direction: 'push' | 'pull') => {
    if (direction === 'push') {
      await CycleRepository.shiftScheduleForwardOneDay();
    } else {
      await CycleRepository.pullScheduleBackOneDay();
    }
    await loadData();
  };

  const handleResetSchedule = async () => {
    await CycleRepository.resetScheduleOverrides();
    await loadData();
  };

  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  const monthGrid = generateMonthGrid(currentYear, currentMonth);
  const monthRows = Array.from({ length: 6 }, (_, r) => monthGrid.slice(r * 7, r * 7 + 7));
  const selectedLogs = logsByDate.get(selectedDate) || [];
  const hasCompletedToday = (logsByDate.get(todayStr) || []).length > 0;
  const anchorDate = getProjectionAnchorDate(todayStr, hasCompletedToday);
  const selectedProjected =
    selectedLogs.length === 0 && selectedDate >= anchorDate
      ? projectScheduleForDate({
          targetDate: selectedDate,
          todayStr,
          hasCompletedToday,
          cycle,
          pointer: cyclePointer,
          routineMap,
          endDate: activePlan?.endDate,
          weeklySchedule,
          dateOverrides,
        })
      : null;
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const dayOfWeekLabels = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  return (
    <View style={styles.container}>
      <AmbientBackdrop />
      <Header
        title="Calendar"
        subtitle={
          hasActiveOverrides
            ? 'Schedule shifted · Tap icon to adjust'
            : 'Completed workouts & upcoming schedule'
        }
        rightAction={
          cycle.length > 0
            ? {
                icon: (
                  <CalendarClock
                    size={18}
                    color={hasActiveOverrides ? Colors.primary : Colors.textSecondary}
                  />
                ),
                onPress: () => setShiftModalVisible(true),
              }
            : undefined
        }
      />

      <ScrollView
        style={styles.contentScroll}
        contentContainerStyle={[styles.content, { paddingBottom: 100 + insets.bottom }]}
      >
        <Card style={styles.monthHeaderCard}>
          <TouchableOpacity onPress={handlePrevMonth} style={styles.navArrow}>
            <ChevronLeft size={22} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.monthTitle}>
            {monthNames[currentMonth - 1]} {currentYear}
          </Text>
          <TouchableOpacity onPress={handleNextMonth} style={styles.navArrow}>
            <ChevronRight size={22} color={Colors.text} />
          </TouchableOpacity>
        </Card>

        <View style={styles.daysHeaderRow}>
          {dayOfWeekLabels.map((d, i) => (
            <Text key={i} style={styles.dayHeaderLabel}>
              {d}
            </Text>
          ))}
        </View>

        <View style={styles.gridRowsContainer}>
          {monthRows.map((row, rIdx) => (
            <View key={rIdx} style={styles.gridRow}>
              {row.map((day) => {
                const dayLogs = logsByDate.get(day.dateString) || [];
                const isSelected = selectedDate === day.dateString;
                const projected =
                  dayLogs.length === 0 && day.dateString >= anchorDate
                    ? projectScheduleForDate({
                        targetDate: day.dateString,
                        todayStr,
                        hasCompletedToday,
                        cycle,
                        pointer: cyclePointer,
                        routineMap,
                        endDate: activePlan?.endDate,
                        weeklySchedule,
                        dateOverrides,
                      })
                    : null;

                return (
                  <TouchableOpacity
                    key={day.dateString}
                    style={[
                      styles.dayCell,
                      !day.isCurrentMonth && styles.dayCellOutside,
                      day.isToday && !isSelected && styles.dayCellToday,
                      isSelected && styles.dayCellSelected,
                    ]}
                    onPress={() => setSelectedDate(day.dateString)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.dayNumberText,
                        !day.isCurrentMonth && styles.dayNumberOutside,
                        day.isToday && !isSelected && styles.dayNumberToday,
                        isSelected && styles.dayNumberSelected,
                      ]}
                    >
                      {day.dayNumber}
                    </Text>

                    <View style={styles.dotsRow}>
                      {dayLogs.length > 0 ? (
                        dayLogs.slice(0, 3).map((l, i) => {
                          const grp = getGroupStyle(getGroupName(l.name), Colors);
                          return (
                            <View
                              key={i}
                              style={[
                                styles.logDot,
                                { backgroundColor: isSelected ? Colors.buttonText : grp.color },
                              ]}
                            />
                          );
                        })
                      ) : projected ? (
                        <View
                          style={[
                            styles.projectedDotRing,
                            {
                              borderColor: isSelected
                                ? Colors.buttonText
                                : projected.kind === 'workout'
                                ? getGroupStyle(getGroupName(projected.routine.name), Colors).color
                                : Colors.sky,
                            },
                          ]}
                        />
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>

        <Text style={styles.sectionHeader}>{formatDate(selectedDate).toUpperCase()}</Text>

        {selectedLogs.length === 0 ? (
          selectedProjected?.kind === 'workout' ? (
            (() => {
              const routine = selectedProjected.routine;
              const grp = getGroupStyle(getGroupName(routine.name), Colors);
              const estMins = estimateRoutineMinutes(routine);
              const exList = routine.exercises || [];
              const visibleEx = exList.slice(0, 4);
              const remainingEx = Math.max(0, exList.length - visibleEx.length);

              return (
                <View style={[styles.projectedCard, { borderLeftColor: grp.color || Colors.primary }]}>
                  <View style={styles.projectedHeaderRow}>
                    <View style={[styles.projectedTagPill, { borderColor: grp.color || Colors.accent }]}>
                      <Text style={[styles.projectedTagText, { color: grp.color || Colors.accent }]}>
                        SCHEDULED · {formatFriendlyDate(selectedDate).toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.projectedMinsText}>
                      {estMins} MIN
                    </Text>
                  </View>
                  <Text style={styles.projectedTitle}>
                    {routine.name}
                  </Text>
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
          ) : selectedProjected?.kind === 'rest' ? (
            <Card style={styles.emptyDayCard}>
              <Moon size={26} color={Colors.sky} />
              <Text style={styles.emptyDayTitle}>Scheduled Rest Day</Text>
              <Text style={styles.emptyDaySub}>
                Recovery day in your rotation on {formatFriendlyDate(selectedDate)}.
              </Text>
            </Card>
          ) : (
            <Card style={styles.emptyDayCard}>
              <Dumbbell size={26} color={Colors.textMuted} />
              <Text style={styles.emptyDayTitle}>No workouts logged</Text>
              <Text style={styles.emptyDaySub}>
                Completed sessions and upcoming scheduled days appear here.
              </Text>
            </Card>
          )
        ) : (
          selectedLogs.map((log) => {
            const grp = getGroupStyle(getGroupName(log.name), Colors);
            return (
              <Card
                key={log.id}
                style={styles.logCard}
                onPress={() => navigation.navigate('CalendarDay', { dateString: selectedDate })}
              >
                <View style={styles.logCardTop}>
                  <View style={styles.logTitleRow}>
                    <View style={[styles.colorDot, { backgroundColor: grp.color }]} />
                    <Text style={styles.logName}>{log.name}</Text>
                  </View>
                  <ChevronRight size={18} color={Colors.textSecondary} />
                </View>

                <View style={styles.statsRow}>
                  <View style={styles.statPill}>
                    <Clock size={13} color={Colors.primary} />
                    <Text style={styles.statText}>{log.durationMinutes} min</Text>
                  </View>
                  <View style={styles.statPill}>
                    <Zap size={13} color={Colors.primary} />
                    <Text style={styles.statText}>{Math.round(log.totalVolume)} kg</Text>
                  </View>
                  <View style={styles.statPill}>
                    <Dumbbell size={13} color={Colors.primary} />
                    <Text style={styles.statText}>{log.totalSets} sets</Text>
                  </View>
                  {log.prCount > 0 ? (
                    <View style={[styles.statPill, { backgroundColor: Colors.goldGlow }]}>
                      <Award size={13} color={Colors.gold} />
                      <Text style={[styles.statText, { color: Colors.gold }]}>{log.prCount} PR</Text>
                    </View>
                  ) : null}
                </View>

                <Button
                  title="Edit / View sets"
                  variant="secondary"
                  size="sm"
                  onPress={() => navigation.navigate('CalendarDay', { dateString: selectedDate })}
                />
              </Card>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={shiftModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setShiftModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>SHIFT SCHEDULE</Text>
              <TouchableOpacity onPress={() => setShiftModalVisible(false)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.shiftModalDesc}>
              Temporarily slide this week&apos;s upcoming lifts forward or back by 1 day. Shifts
              absorb into your next rest day so next week stays aligned.
            </Text>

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

            <View style={styles.shiftPreviewBox}>
              {pushPreview ? (
                <Text style={styles.shiftPreviewLine}>Push +1: {pushPreview.summary}</Text>
              ) : null}
              {pullPreview ? (
                <Text style={styles.shiftPreviewLine}>Pull -1: {pullPreview.summary}</Text>
              ) : null}
            </View>

            {hasActiveOverrides ? (
              <Button
                title="Reset to Original Plan"
                variant="secondary"
                size="sm"
                icon={<RotateCcw size={13} color={Colors.primary} />}
                onPress={handleResetSchedule}
              />
            ) : null}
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
    shiftHeaderBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingVertical: 7,
      paddingHorizontal: 11,
      borderRadius: 4,
      backgroundColor: Colors.card,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
    },
    shiftHeaderBtnActive: {
      borderColor: Colors.primaryBorder,
      backgroundColor: Colors.primarySoft,
    },
    shiftHeaderText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 11,
      letterSpacing: 0.7,
      color: Colors.textSecondary,
    },
  contentScroll: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 14,
  },
  monthHeaderCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  navArrow: {
    padding: 6,
  },
  monthTitle: {
    fontFamily: FontFamily.displayExtraBold,
    fontSize: 17,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: Colors.text,
  },
  daysHeaderRow: {
    flexDirection: 'row',
    gap: 5,
  },
  dayHeaderLabel: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: Colors.textMuted,
  },
  gridRowsContainer: {
    gap: 5,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 5,
  },
  dayCell: {
    flex: 1,
    aspectRatio: 1,
    backgroundColor: Colors.card,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 2,
  },
  dayCellOutside: {
    opacity: 0.25,
  },
  dayCellToday: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primarySoft,
  },
  dayCellSelected: {
    borderColor: Colors.buttonBg,
    borderWidth: 1,
    backgroundColor: Colors.buttonBg,
  },
  dayNumberText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 12,
    color: Colors.text,
    fontVariant: ['tabular-nums'],
  },
  dayNumberOutside: {
    color: Colors.textMuted,
  },
  dayNumberToday: {
    color: Colors.primary,
  },
  dayNumberSelected: {
    color: Colors.buttonText,
  },
  dotsRow: {
    flexDirection: 'row',
    height: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  logDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  projectedDotRing: {
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1.8,
    backgroundColor: 'transparent',
  },
  projectedCard: {
    backgroundColor: Colors.card,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderLeftWidth: 5,
    borderLeftColor: Colors.primary,
    padding: 16,
    gap: 10,
  },
  projectedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  projectedTagPill: {
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.accent,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 3,
  },
  projectedTagText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: Colors.accent,
  },
  projectedMinsText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  projectedTitle: {
    fontFamily: FontFamily.displayExtraBold,
    fontSize: 20,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: Colors.text,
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
    justifyContent: 'space-between',
    alignItems: 'center',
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
  sectionHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 1,
    marginTop: 4,
  },
  emptyDayCard: {
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  emptyDayTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
  },
  emptyDaySub: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  logCard: {
    padding: 16,
    gap: 12,
  },
  logCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  logName: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.cardElevated,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  statText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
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
    gap: 12,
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
  shiftModalDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  shiftBtnsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  shiftPreviewBox: {
    backgroundColor: Colors.cardElevated,
    borderRadius: 4,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 4,
  },
  shiftPreviewLine: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    lineHeight: 16,
  },
});
