import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, FlatList, Alert } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Dumbbell, Plus, Play, Edit3, Trash2, Calendar, Clock, Award, ChevronRight, Zap } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { Routine, WorkoutLog } from '../types';

export const WorkoutsLibraryScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const [activeTab, setActiveTab] = useState<'templates' | 'history'>('templates');
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [logs, setLogs] = useState<WorkoutLog[]>([]);

  const loadData = async () => {
    const allRoutines = await RoutineRepository.getAll();
    const allLogs = await WorkoutLogRepository.getAll();
    setRoutines(allRoutines);
    setLogs(allLogs);
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const handleDeleteRoutine = (routine: Routine) => {
    Alert.alert('Delete Routine', `Are you sure you want to delete "${routine.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await RoutineRepository.delete(routine.id);
          loadData();
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <Header
        title="WORKOUTS"
        subtitle="Saved routines & completed training sessions"
        rightAction={
          activeTab === 'templates'
            ? {
                icon: <Plus size={20} color={Colors.primary} />,
                onPress: () => navigation.navigate('RoutineEditor'),
              }
            : undefined
        }
      />

      {/* Tabs Switcher */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'templates' && styles.tabBtnActive]}
          onPress={() => setActiveTab('templates')}
        >
          <Text style={[styles.tabText, activeTab === 'templates' && styles.tabTextActive]}>
            TEMPLATES ({routines.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'history' && styles.tabBtnActive]}
          onPress={() => setActiveTab('history')}
        >
          <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>
            HISTORY LOGS ({logs.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Templates View */}
      {activeTab === 'templates' ? (
        <ScrollView style={styles.listWrapper} contentContainerStyle={styles.listContent}>
          <TouchableOpacity
            style={styles.createCard}
            onPress={() => navigation.navigate('RoutineEditor')}
            activeOpacity={0.8}
          >
            <View style={styles.createIconWrapper}>
              <Plus size={20} color={Colors.primary} />
            </View>
            <View>
              <Text style={styles.createTitle}>Create New Routine Template</Text>
              <Text style={styles.createSub}>Build custom splits, target sets, reps & RPE</Text>
            </View>
          </TouchableOpacity>

          {routines.map((routine) => (
            <Card key={routine.id} style={styles.routineCard}>
              <View style={styles.routineHeader}>
                <View style={styles.routineTitleRow}>
                  <View style={[styles.colorIndicator, { backgroundColor: routine.colorHex || Colors.primary }]} />
                  <Text style={styles.routineName}>{routine.name}</Text>
                </View>
                <Badge label={routine.targetSplit || 'Split'} variant="secondary" size="sm" />
              </View>

              {routine.description ? (
                <Text style={styles.routineDescription}>{routine.description}</Text>
              ) : null}

              {/* Exercises in Routine */}
              <View style={styles.exerciseList}>
                {(routine.exercises || []).map((re, idx) => (
                  <View key={idx} style={styles.exerciseRow}>
                    <Text style={styles.exerciseBullet}>•</Text>
                    <Text style={styles.exerciseNameText}>{re.exercise?.name || 'Exercise'}</Text>
                    <Text style={styles.exerciseSetsText}>
                      {re.targetSets} sets • {re.targetRepsMin}-{re.targetRepsMax} reps
                    </Text>
                  </View>
                ))}
              </View>

              {/* Action Buttons */}
              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.actionIconBtn}
                  onPress={() => navigation.navigate('RoutineEditor', { routineId: routine.id })}
                >
                  <Edit3 size={16} color={Colors.textSecondary} />
                  <Text style={styles.actionBtnText}>Edit</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionIconBtn}
                  onPress={() => handleDeleteRoutine(routine)}
                >
                  <Trash2 size={16} color={Colors.danger} />
                  <Text style={[styles.actionBtnText, { color: Colors.danger }]}>Delete</Text>
                </TouchableOpacity>

                <View style={{ flex: 1 }} />

                <Button
                  title="START LIFT"
                  size="sm"
                  icon={<Play size={14} color={Colors.buttonText} fill={Colors.buttonText} />}
                  onPress={() => navigation.navigate('ActiveWorkout', { routineId: routine.id })}
                />
              </View>
            </Card>
          ))}
        </ScrollView>
      ) : (
        /* History Log View */
        <ScrollView style={styles.listWrapper} contentContainerStyle={styles.listContent}>
          {logs.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Dumbbell size={40} color={Colors.textMuted} />
              <Text style={styles.emptyTitle}>No Workouts Completed Yet</Text>
              <Text style={styles.emptySub}>
                Start your first training session from the Today tab or Routine templates.
              </Text>
            </View>
          ) : (
            logs.map((log) => {
              const formattedDate = new Date(log.startTime).toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              });

              return (
                <Card key={log.id} style={styles.historyCard}>
                  <View style={styles.historyTop}>
                    <Text style={styles.historyTitle}>{log.name}</Text>
                    <Text style={styles.historyDate}>{formattedDate}</Text>
                  </View>

                  <View style={styles.historyStatsRow}>
                    <View style={styles.statBox}>
                      <Clock size={14} color={Colors.primary} />
                      <Text style={styles.statVal}>{log.durationMinutes} mins</Text>
                    </View>
                    <View style={styles.statBox}>
                      <Zap size={14} color={Colors.primary} />
                      <Text style={styles.statVal}>{Math.round(log.totalVolume)} kg vol</Text>
                    </View>
                    <View style={styles.statBox}>
                      <Dumbbell size={14} color={Colors.primary} />
                      <Text style={styles.statVal}>{log.totalSets} sets</Text>
                    </View>
                    {log.prCount > 0 ? (
                      <View style={[styles.statBox, styles.statBoxPR]}>
                        <Award size={14} color={Colors.gold} />
                        <Text style={[styles.statVal, { color: Colors.gold }]}>{log.prCount} PRs</Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Summary of performed sets */}
                  <View style={styles.historySetsPreview}>
                    {(log.sets || []).slice(0, 4).map((s, idx) => (
                      <Text key={idx} style={styles.historySetItemText}>
                        Set {s.setNumber}: {s.weight} kg × {s.reps} reps {s.isPr ? '🏆' : ''}
                      </Text>
                    ))}
                    {(log.sets?.length || 0) > 4 ? (
                      <Text style={styles.historyMoreSetsText}>
                        + {(log.sets?.length || 0) - 4} more sets
                      </Text>
                    ) : null}
                  </View>
                </Card>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 14,
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.cardElevated,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  tabBtnActive: {
    backgroundColor: 'rgba(255, 59, 48, 0.18)',
    borderColor: Colors.primary,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  tabTextActive: {
    color: Colors.primary,
  },
  listWrapper: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 14,
  },
  createCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: Colors.cardElevated,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 59, 48, 0.4)',
    borderStyle: 'dashed',
  },
  createIconWrapper: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 59, 48, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
  },
  createSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  routineCard: {
    padding: 16,
  },
  routineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  routineTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  colorIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  routineName: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    flex: 1,
  },
  routineDescription: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  exerciseList: {
    backgroundColor: Colors.cardElevated,
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
    gap: 6,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  exerciseBullet: {
    color: Colors.primary,
    fontSize: 14,
  },
  exerciseNameText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  exerciseSetsText: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: Colors.cardElevated,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  historyCard: {
    padding: 16,
  },
  historyTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  historyDate: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  historyStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  statBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.cardElevated,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  statBoxPR: {
    backgroundColor: 'rgba(255, 214, 10, 0.15)',
  },
  statVal: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  historySetsPreview: {
    backgroundColor: Colors.cardElevated,
    borderRadius: 8,
    padding: 8,
    gap: 4,
  },
  historySetItemText: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  historyMoreSetsText: {
    fontSize: 11,
    color: Colors.primary,
    fontWeight: '700',
    marginTop: 2,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  emptySub: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 30,
  },
});
