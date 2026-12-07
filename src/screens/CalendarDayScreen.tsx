import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Clock, Zap, Dumbbell, Award } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Card } from '../components/Card';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { formatFriendlyDate } from '../utils/dateUtils';
import { Exercise, SetLog, WorkoutLog } from '../types';

export const CalendarDayScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const dateString: string = route.params?.dateString || '';

  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [exerciseMap, setExerciseMap] = useState<Map<string, Exercise>>(new Map());

  useEffect(() => {
    const load = async () => {
      const [dayLogs, exercises] = await Promise.all([
        WorkoutLogRepository.getLogsForDate(dateString),
        ExerciseRepository.getAll(),
      ]);
      setLogs(dayLogs);
      setExerciseMap(new Map(exercises.map((e) => [e.id, e])));
    };
    load();
  }, [dateString]);

  const groupSetsByExercise = (sets: SetLog[]) => {
    const groups: { exerciseId: string; exerciseName: string; sets: SetLog[] }[] = [];
    const map = new Map<string, { exerciseId: string; exerciseName: string; sets: SetLog[] }>();
    for (const s of sets) {
      let grp = map.get(s.exerciseId);
      if (!grp) {
        grp = {
          exerciseId: s.exerciseId,
          exerciseName: exerciseMap.get(s.exerciseId)?.name || s.exerciseId,
          sets: [],
        };
        map.set(s.exerciseId, grp);
        groups.push(grp);
      }
      grp.sets.push(s);
    }
    return groups;
  };

  return (
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: Math.max(14, insets.top + 8) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <ArrowLeft size={20} color={Colors.text} />
        </TouchableOpacity>
        <View>
          <Text style={styles.title}>{formatFriendlyDate(dateString)}</Text>
          <Text style={styles.subtitle}>{dateString}</Text>
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {logs.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>No logged sessions on this date.</Text>
          </Card>
        ) : (
          logs.map((log) => {
            const grouped = groupSetsByExercise(log.sets || []);
            return (
              <View key={log.id} style={{ gap: 12 }}>
                <Card style={styles.summaryCard}>
                  <Text style={styles.workoutName}>{log.name}</Text>
                  <View style={styles.statsRow}>
                    <View style={styles.statPill}>
                      <Clock size={14} color={Colors.primary} />
                      <Text style={styles.statText}>{log.durationMinutes} min</Text>
                    </View>
                    <View style={styles.statPill}>
                      <Zap size={14} color={Colors.primary} />
                      <Text style={styles.statText}>{Math.round(log.totalVolume)} kg</Text>
                    </View>
                    <View style={styles.statPill}>
                      <Dumbbell size={14} color={Colors.primary} />
                      <Text style={styles.statText}>{log.totalSets} sets</Text>
                    </View>
                    {log.prCount > 0 ? (
                      <View style={[styles.statPill, { backgroundColor: Colors.goldGlow }]}>
                        <Award size={14} color={Colors.gold} />
                        <Text style={[styles.statText, { color: Colors.gold }]}>{log.prCount} PR</Text>
                      </View>
                    ) : null}
                  </View>
                </Card>

                {grouped.map((g, idx) => (
                  <Card key={`${g.exerciseId}_${idx}`} style={styles.exCard}>
                    <TouchableOpacity
                      onPress={() => navigation.navigate('ExerciseDetail', { exerciseId: g.exerciseId })}
                    >
                      <Text style={styles.exName}>{g.exerciseName}</Text>
                    </TouchableOpacity>
                    <View style={styles.setsList}>
                      {g.sets.map((s, sIdx) => (
                        <View key={s.id} style={styles.setRow}>
                          <Text style={styles.setNum}>Set {sIdx + 1}</Text>
                          <Text style={styles.setVal}>
                            {s.weight} kg × {s.reps} reps
                          </Text>
                          {s.isPr ? <Award size={14} color={Colors.gold} /> : null}
                        </View>
                      ))}
                    </View>
                  </Card>
                ))}
              </View>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 19,
    fontWeight: '900',
    color: Colors.text,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  emptyCard: {
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  summaryCard: {
    padding: 16,
    gap: 10,
  },
  workoutName: {
    fontSize: 20,
    fontWeight: '900',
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
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  statText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  exCard: {
    padding: 14,
    gap: 10,
  },
  exName: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primary,
  },
  setsList: {
    gap: 6,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.cardElevated,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  setNum: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    width: 44,
  },
  setVal: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
  },
});
