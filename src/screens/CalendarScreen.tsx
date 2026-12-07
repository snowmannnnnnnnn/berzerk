import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Clock, Zap, Dumbbell, Award } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { formatDate, generateMonthGrid, getTodayDateString, toLocalDateString } from '../utils/dateUtils';
import { getGroupName, getGroupStyle } from '../utils/workoutGroups';
import { WorkoutLog } from '../types';

export const CalendarScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  const [logsByDate, setLogsByDate] = useState<Map<string, WorkoutLog[]>>(new Map());

  const loadData = async () => {
    const allLogs = await WorkoutLogRepository.getAll();
    const map = new Map<string, WorkoutLog[]>();
    for (const log of allLogs) {
      const ds = toLocalDateString(new Date(log.startTime));
      const arr = map.get(ds) || [];
      arr.push(log);
      map.set(ds, arr);
    }
    setLogsByDate(map);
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
  const monthRows = Array.from({ length: 6 }, (_, r) => monthGrid.slice(r * 7, r * 7 + 7));
  const selectedLogs = logsByDate.get(selectedDate) || [];
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const dayOfWeekLabels = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  return (
    <View style={styles.container}>
      <Header title="HISTORY" subtitle="Completed workouts by date" />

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
                      {dayLogs.slice(0, 3).map((l, i) => {
                        const grp = getGroupStyle(getGroupName(l.name));
                        return (
                          <View
                            key={i}
                            style={[
                              styles.logDot,
                              { backgroundColor: isSelected ? Colors.buttonText : grp.color },
                            ]}
                          />
                        );
                      })}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>

        <Text style={styles.sectionHeader}>{formatDate(selectedDate).toUpperCase()}</Text>

        {selectedLogs.length === 0 ? (
          <Card style={styles.emptyDayCard}>
            <Dumbbell size={26} color={Colors.textMuted} />
            <Text style={styles.emptyDayTitle}>No workouts logged</Text>
            <Text style={styles.emptyDaySub}>
              Completed sessions appear here with colored markers so you can inspect every set.
            </Text>
          </Card>
        ) : (
          selectedLogs.map((log) => {
            const grp = getGroupStyle(getGroupName(log.name));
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
                  title="View full workout sets"
                  variant="secondary"
                  size="sm"
                  onPress={() => navigation.navigate('CalendarDay', { dateString: selectedDate })}
                />
              </Card>
            );
          })
        )}
      </ScrollView>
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
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
  },
  daysHeaderRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayHeaderLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  gridRowsContainer: {
    gap: 6,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayCell: {
    flex: 1,
    aspectRatio: 1,
    backgroundColor: Colors.card,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.cardBorder,
    gap: 2,
  },
  dayCellOutside: {
    opacity: 0.28,
  },
  dayCellToday: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primarySoft,
  },
  dayCellSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary,
  },
  dayNumberText: {
    fontSize: 13,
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
});
