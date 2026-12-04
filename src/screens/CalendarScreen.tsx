import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, FlatList, Alert } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Wand2, Plus, Play, CheckCircle2, Dumbbell, X } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { CalendarRepository } from '../database/repositories/calendarRepository';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { generateMonthGrid, getTodayDateString, formatDate } from '../utils/dateUtils';
import { CalendarSchedule, Routine } from '../types';

export const CalendarScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth() + 1); // 1-12
  const [schedules, setSchedules] = useState<CalendarSchedule[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());

  // Assign Day Modal
  const [assignModalVisible, setAssignModalVisible] = useState(false);

  // Auto-Generate Split Modal
  const [autoGenModalVisible, setAutoGenModalVisible] = useState(false);
  const [selectedSplitRoutines, setSelectedSplitRoutines] = useState<string[]>([]);
  const [selectedDaysOfWeek, setSelectedDaysOfWeek] = useState<number[]>([1, 2, 4, 5]); // Default Mon, Tue, Thu, Fri

  const loadData = async () => {
    const monthSchedules = await CalendarRepository.getMonthSchedules(currentYear, currentMonth);
    const allRoutines = await RoutineRepository.getAll();
    setSchedules(monthSchedules);
    setRoutines(allRoutines);
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [currentYear, currentMonth])
  );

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
  const scheduleMap = new Map(schedules.map((s) => [s.dateString, s]));
  const selectedSchedule = scheduleMap.get(selectedDate);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const handleAssignRoutine = async (routineId?: string) => {
    await CalendarRepository.assignRoutineToDate(selectedDate, routineId);
    setAssignModalVisible(false);
    loadData();
  };

  const toggleDayOfWeek = (day: number) => {
    if (selectedDaysOfWeek.includes(day)) {
      setSelectedDaysOfWeek(selectedDaysOfWeek.filter((d) => d !== day));
    } else {
      setSelectedDaysOfWeek([...selectedDaysOfWeek, day].sort());
    }
  };

  const handleGenerateMonthPlan = async () => {
    if (selectedSplitRoutines.length === 0) {
      Alert.alert('Select Routines', 'Please select at least one routine template for your split.');
      return;
    }
    if (selectedDaysOfWeek.length === 0) {
      Alert.alert('Select Days', 'Please select at least one training day of the week.');
      return;
    }

    await CalendarRepository.generateMonthPlan(
      currentYear,
      currentMonth,
      selectedSplitRoutines,
      selectedDaysOfWeek
    );

    setAutoGenModalVisible(false);
    loadData();
  };

  const dayOfWeekLabels = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  return (
    <View style={styles.container}>
      <Header
        title="MESOCYCLE"
        subtitle="Monthly schedule & split periodization"
        rightAction={{
          icon: <Wand2 size={20} color={Colors.primary} />,
          onPress: () => setAutoGenModalVisible(true),
        }}
      />

      <ScrollView style={styles.contentScroll} contentContainerStyle={styles.content}>
        {/* Month Navigation Card */}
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

        {/* Days of week header */}
        <View style={styles.daysHeaderRow}>
          {dayOfWeekLabels.map((d, i) => (
            <Text key={i} style={styles.dayHeaderLabel}>
              {d}
            </Text>
          ))}
        </View>

        {/* Calendar Grid */}
        <View style={styles.gridContainer}>
          {monthGrid.map((day, idx) => {
            const hasSchedule = scheduleMap.get(day.dateString);
            const isSelected = selectedDate === day.dateString;

            return (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.dayCell,
                  !day.isCurrentMonth && styles.dayCellOutside,
                  day.isToday && styles.dayCellToday,
                  isSelected && styles.dayCellSelected,
                ]}
                onPress={() => setSelectedDate(day.dateString)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.dayNumberText,
                    !day.isCurrentMonth && styles.dayNumberOutside,
                    day.isToday && styles.dayNumberToday,
                    isSelected && styles.dayNumberSelected,
                  ]}
                >
                  {day.dayNumber}
                </Text>

                {hasSchedule?.routine ? (
                  <View
                    style={[
                      styles.routineDot,
                      { backgroundColor: hasSchedule.routine.colorHex || Colors.primary },
                      hasSchedule.isCompleted && styles.completedDot,
                    ]}
                  />
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Selected Date Details Card */}
        <Text style={styles.sectionHeader}>SELECTED DAY: {formatDate(selectedDate).toUpperCase()}</Text>
        {selectedSchedule && selectedSchedule.routine ? (
          <Card style={styles.dayDetailsCard} glow>
            <View style={styles.dayCardTop}>
              <View style={styles.dayCardHeaderRow}>
                <View
                  style={[styles.colorPill, { backgroundColor: selectedSchedule.routine.colorHex || Colors.primary }]}
                />
                <Text style={styles.routineDetailName}>{selectedSchedule.routine.name}</Text>
              </View>
              {selectedSchedule.isCompleted ? (
                <View style={styles.completedTag}>
                  <CheckCircle2 size={14} color={Colors.success} />
                  <Text style={styles.completedTagText}>DONE</Text>
                </View>
              ) : (
                <Badge label={selectedSchedule.routine.targetSplit || 'Split'} variant="primary" />
              )}
            </View>

            <Text style={styles.routineDetailDesc}>
              {selectedSchedule.routine.description || 'Planned routine session'}
            </Text>

            <View style={styles.routineExercisesSummary}>
              {(selectedSchedule.routine.exercises || []).map((re, i) => (
                <Text key={i} style={styles.exSummaryText}>
                  • {re.exercise?.name} ({re.targetSets} sets × {re.targetRepsMin}-{re.targetRepsMax} reps)
                </Text>
              ))}
            </View>

            <View style={styles.dayActionRow}>
              <Button
                title="CHANGE WORKOUT"
                variant="secondary"
                size="sm"
                onPress={() => setAssignModalVisible(true)}
              />
              <Button
                title="START LIFT"
                variant="primary"
                size="sm"
                icon={<Play size={14} color={Colors.buttonText} fill={Colors.buttonText} />}
                onPress={() => navigation.navigate('ActiveWorkout', { routineId: selectedSchedule.routine?.id })}
              />
            </View>
          </Card>
        ) : (
          <Card style={styles.noScheduleCard}>
            <Dumbbell size={28} color={Colors.textMuted} />
            <Text style={styles.noScheduleTitle}>No Workout Assigned</Text>
            <Text style={styles.noScheduleSub}>
              Schedule a routine for this date or generate a monthly split rotation.
            </Text>
            <Button
              title="ASSIGN WORKOUT"
              variant="secondary"
              size="md"
              icon={<Plus size={16} color={Colors.text} />}
              onPress={() => setAssignModalVisible(true)}
            />
          </Card>
        )}
      </ScrollView>

      {/* Assign Routine Modal */}
      <Modal visible={assignModalVisible} transparent animationType="slide" onRequestClose={() => setAssignModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>ASSIGN ROUTINE ({selectedDate})</Text>
              <TouchableOpacity onPress={() => setAssignModalVisible(false)}>
                <X size={22} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 30 }}>
              <TouchableOpacity style={styles.restDayOption} onPress={() => handleAssignRoutine(undefined)}>
                <Text style={styles.restDayText}>Clear / Mark as Rest Day</Text>
              </TouchableOpacity>

              {routines.map((r) => (
                <TouchableOpacity
                  key={r.id}
                  style={styles.routineOptionItem}
                  onPress={() => handleAssignRoutine(r.id)}
                >
                  <View style={[styles.colorPill, { backgroundColor: r.colorHex || Colors.primary }]} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.routineOptionTitle}>{r.name}</Text>
                    <Text style={styles.routineOptionSub}>
                      {r.targetSplit} • {r.exercises?.length || 0} exercises
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Auto-Generate Split Modal */}
      <Modal visible={autoGenModalVisible} transparent animationType="slide" onRequestClose={() => setAutoGenModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Wand2 size={20} color={Colors.primary} />
                <Text style={styles.modalTitle}>AUTO-GENERATE MESOCYCLE</Text>
              </View>
              <TouchableOpacity onPress={() => setAutoGenModalVisible(false)}>
                <X size={22} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 30 }}>
              <Text style={styles.autoGenDesc}>
                Select the routines in order of rotation (e.g. Push → Pull → Legs) and pick the active days of the week to automatically schedule the month.
              </Text>

              {/* Day of Week Selector */}
              <Text style={styles.fieldLabel}>ACTIVE TRAINING DAYS OF WEEK</Text>
              <View style={styles.daysPickerRow}>
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label, i) => {
                  const isSelected = selectedDaysOfWeek.includes(i);
                  return (
                    <TouchableOpacity
                      key={i}
                      style={[styles.dayPickBtn, isSelected && styles.dayPickBtnActive]}
                      onPress={() => toggleDayOfWeek(i)}
                    >
                      <Text style={[styles.dayPickText, isSelected && styles.dayPickTextActive]}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Routine Rotation Selector */}
              <Text style={styles.fieldLabel}>SELECT ROUTINE SPLIT ROTATION</Text>
              {routines.map((r) => {
                const isSelected = selectedSplitRoutines.includes(r.id);
                return (
                  <TouchableOpacity
                    key={r.id}
                    style={[styles.splitRoutineItem, isSelected && styles.splitRoutineItemActive]}
                    onPress={() => {
                      if (isSelected) {
                        setSelectedSplitRoutines(selectedSplitRoutines.filter((id) => id !== r.id));
                      } else {
                        setSelectedSplitRoutines([...selectedSplitRoutines, r.id]);
                      }
                    }}
                  >
                    <View style={[styles.colorPill, { backgroundColor: r.colorHex || Colors.primary }]} />
                    <Text style={styles.splitRoutineText}>{r.name}</Text>
                    {isSelected ? <Badge label="IN ROTATION" variant="primary" /> : null}
                  </TouchableOpacity>
                );
              })}

              <Button
                title="GENERATE MONTH PLAN"
                size="lg"
                icon={<Wand2 size={18} color={Colors.buttonText} />}
                onPress={handleGenerateMonthPlan}
                style={{ marginTop: 10 }}
              />
            </ScrollView>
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
  contentScroll: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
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
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: 0.5,
  },
  daysHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  dayHeaderLabel: {
    width: 40,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 4,
  },
  dayCell: {
    width: '13.5%',
    aspectRatio: 1,
    backgroundColor: Colors.card,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  dayCellOutside: {
    opacity: 0.25,
  },
  dayCellToday: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
  },
  dayCellSelected: {
    borderColor: Colors.primary,
    borderWidth: 2,
    backgroundColor: Colors.cardElevated,
  },
  dayNumberText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
  },
  dayNumberOutside: {
    color: Colors.textMuted,
  },
  dayNumberToday: {
    color: Colors.primary,
  },
  dayNumberSelected: {
    color: '#FFFFFF',
  },
  routineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 3,
  },
  completedDot: {
    backgroundColor: Colors.success,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 1,
    marginTop: 8,
  },
  dayDetailsCard: {
    padding: 16,
    gap: 12,
  },
  dayCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  colorPill: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  routineDetailName: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    flex: 1,
  },
  completedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(48, 209, 88, 0.15)',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  completedTagText: {
    color: Colors.success,
    fontSize: 11,
    fontWeight: '800',
  },
  routineDetailDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  routineExercisesSummary: {
    backgroundColor: Colors.cardElevated,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  exSummaryText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  dayActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  noScheduleCard: {
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  noScheduleTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  noScheduleSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    maxHeight: '80%',
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  restDayOption: {
    backgroundColor: Colors.cardElevated,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  restDayText: {
    color: Colors.danger,
    fontWeight: '800',
    fontSize: 13,
  },
  routineOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cardElevated,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  routineOptionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
  },
  routineOptionSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  autoGenDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  daysPickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  dayPickBtn: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 10,
    backgroundColor: Colors.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  dayPickBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  dayPickText: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  dayPickTextActive: {
    color: Colors.buttonText,
  },
  splitRoutineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.cardElevated,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  splitRoutineItemActive: {
    borderColor: Colors.primary,
    backgroundColor: 'rgba(255, 59, 48, 0.15)',
  },
  splitRoutineText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
});
