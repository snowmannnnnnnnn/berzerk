import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, Modal, FlatList } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Play, Check, Plus, Trash2, Timer, Disc, RefreshCw, X, Award, ChevronDown, CheckCircle2 } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge, SetTypeBadge } from '../components/Badge';
import { RestTimerModal } from '../components/RestTimerModal';
import { PlateCalculatorModal } from '../components/PlateCalculatorModal';
import { SwapExerciseModal } from '../components/SwapExerciseModal';
import { PRCelebrationModal } from '../components/PRCelebrationModal';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { PRRepository } from '../database/repositories/prRepository';
import { CalendarRepository } from '../database/repositories/calendarRepository';
import { calculate1RM, calculateSetVolume } from '../utils/prCalculator';
import { getTodayDateString } from '../utils/dateUtils';
import { Exercise, SetLog, SetType, WorkoutLog, Routine } from '../types';

interface ActiveExerciseItem {
  exercise: Exercise;
  notes?: string;
  restSeconds: number;
  sets: {
    id: string;
    setNumber: number;
    setType: SetType;
    weight: string;
    reps: string;
    rpe: string;
    isCompleted: boolean;
    previousWeight?: number;
    previousReps?: number;
    isPR?: boolean;
  }[];
}

export const ActiveWorkoutScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const routineId = route.params?.routineId;

  const [workoutName, setWorkoutName] = useState('Freestyle Lift');
  const [activeExercises, setActiveExercises] = useState<ActiveExerciseItem[]>([]);
  const [startTime] = useState<string>(new Date().toISOString());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Modals
  const [restTimerVisible, setRestTimerVisible] = useState(false);
  const [currentRestSec, setCurrentRestSec] = useState(90);
  const [plateCalcVisible, setPlateCalcVisible] = useState(false);
  const [targetPlateWeight, setTargetPlateWeight] = useState(100);

  // Swap Exercise
  const [swapModalVisible, setSwapModalVisible] = useState(false);
  const [swapTargetIndex, setSwapTargetIndex] = useState<number | null>(null);

  // PR Celebration
  const [prModalVisible, setPrModalVisible] = useState(false);
  const [prDetails, setPrDetails] = useState<{ exerciseName: string; prType: '1RM' | 'Weight' | 'Volume' | 'Reps'; value: number; weight: number; reps: number } | null>(null);

  // Add Exercise Modal
  const [addExModalVisible, setAddExModalVisible] = useState(false);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);

  useEffect(() => {
    loadInitialData();
  }, [routineId]);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((sec) => sec + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const loadInitialData = async () => {
    const all = await ExerciseRepository.getAll();
    setAllExercises(all);

    if (routineId) {
      const routine = await RoutineRepository.getById(routineId);
      if (routine) {
        setWorkoutName(routine.name);

        const loadedItems: ActiveExerciseItem[] = [];
        for (const re of routine.exercises || []) {
          if (!re.exercise) continue;

          // Fetch previous performance ghost values
          const prevSets = await WorkoutLogRepository.getPreviousSetsForExercise(re.exercise.id);

          const sets = [];
          for (let s = 1; s <= re.targetSets; s++) {
            const prevSet = prevSets[s - 1];
            sets.push({
              id: `temp_${re.exercise.id}_${s}`,
              setNumber: s,
              setType: 'N' as SetType,
              weight: prevSet ? String(prevSet.weight) : '',
              reps: prevSet ? String(prevSet.reps) : String(re.targetRepsMin),
              rpe: String(re.targetRpe || 8),
              isCompleted: false,
              previousWeight: prevSet?.weight,
              previousReps: prevSet?.reps,
            });
          }

          loadedItems.push({
            exercise: re.exercise,
            notes: re.notes,
            restSeconds: re.restSeconds || 90,
            sets,
          });
        }
        setActiveExercises(loadedItems);
      }
    }
  };

  const handleToggleSetComplete = async (exIndex: number, setIndex: number) => {
    const exItem = activeExercises[exIndex];
    const setItem = exItem.sets[setIndex];
    const newCompleted = !setItem.isCompleted;

    const updated = [...activeExercises];
    updated[exIndex].sets[setIndex].isCompleted = newCompleted;
    setActiveExercises(updated);

    if (newCompleted) {
      const weight = parseFloat(setItem.weight) || 0;
      const reps = parseInt(setItem.reps) || 0;
      const estimated1RM = calculate1RM(weight, reps);

      // Trigger rest timer
      setCurrentRestSec(exItem.restSeconds || 90);
      setRestTimerVisible(true);

      // Check for PR
      if (weight > 0 && reps > 0) {
        const prCheck = await PRRepository.checkAndRecordPR(exItem.exercise.id, weight, reps, estimated1RM);
        if (prCheck.isPR && prCheck.prType) {
          updated[exIndex].sets[setIndex].isPR = true;
          setActiveExercises([...updated]);

          setPrDetails({
            exerciseName: exItem.exercise.name,
            prType: prCheck.prType,
            value: prCheck.prType === '1RM' ? estimated1RM : weight,
            weight,
            reps,
          });
          setPrModalVisible(true);
        }
      }
    }
  };

  const handleAddSet = (exIndex: number) => {
    const updated = [...activeExercises];
    const currentSets = updated[exIndex].sets;
    const lastSet = currentSets[currentSets.length - 1];

    currentSets.push({
      id: `temp_${updated[exIndex].exercise.id}_${currentSets.length + 1}`,
      setNumber: currentSets.length + 1,
      setType: 'N',
      weight: lastSet ? lastSet.weight : '',
      reps: lastSet ? lastSet.reps : '10',
      rpe: '8',
      isCompleted: false,
    });
    setActiveExercises(updated);
  };

  const handleRemoveSet = (exIndex: number, setIndex: number) => {
    const updated = [...activeExercises];
    updated[exIndex].sets = updated[exIndex].sets.filter((_, i) => i !== setIndex);
    // Re-index remaining sets
    updated[exIndex].sets.forEach((s, idx) => {
      s.setNumber = idx + 1;
    });
    setActiveExercises(updated);
  };

  const handleSwapExercise = (newExercise: Exercise) => {
    if (swapTargetIndex === null) return;
    const updated = [...activeExercises];
    updated[swapTargetIndex].exercise = newExercise;
    setActiveExercises(updated);
    setSwapTargetIndex(null);
  };

  const handleAddExerciseToWorkout = async (exercise: Exercise) => {
    const prevSets = await WorkoutLogRepository.getPreviousSetsForExercise(exercise.id);
    const sets = [
      {
        id: `temp_${exercise.id}_1`,
        setNumber: 1,
        setType: 'N' as SetType,
        weight: prevSets[0] ? String(prevSets[0].weight) : '',
        reps: prevSets[0] ? String(prevSets[0].reps) : '10',
        rpe: '8',
        isCompleted: false,
        previousWeight: prevSets[0]?.weight,
        previousReps: prevSets[0]?.reps,
      },
    ];

    setActiveExercises((prev) => [
      ...prev,
      {
        exercise,
        restSeconds: 90,
        sets,
      },
    ]);
    setAddExModalVisible(false);
  };

  const handleFinishWorkout = async () => {
    const completedSetsList: Omit<SetLog, 'id' | 'workoutLogId'>[] = [];
    let totalVolume = 0;
    let prCount = 0;

    for (const ex of activeExercises) {
      for (const s of ex.sets) {
        if (s.isCompleted) {
          const weight = parseFloat(s.weight) || 0;
          const reps = parseInt(s.reps) || 0;
          const e1rm = calculate1RM(weight, reps);
          totalVolume += calculateSetVolume(weight, reps);
          if (s.isPR) prCount++;

          completedSetsList.push({
            exerciseId: ex.exercise.id,
            setNumber: s.setNumber,
            setType: s.setType,
            weight,
            reps,
            rpe: parseFloat(s.rpe) || undefined,
            isCompleted: true,
            estimatedOneRepMax: e1rm,
            isPr: Boolean(s.isPR),
          });
        }
      }
    }

    if (completedSetsList.length === 0) {
      Alert.alert('No Completed Sets', 'Please complete at least one set before finishing the workout.');
      return;
    }

    const durationMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    const now = new Date().toISOString();

    const savedLog = await WorkoutLogRepository.save({
      routineId,
      name: workoutName,
      startTime,
      endTime: now,
      durationMinutes,
      totalVolume,
      totalSets: completedSetsList.length,
      prCount,
      notes: '',
      rating: 5,
      sets: completedSetsList,
    });

    // Mark today's schedule as completed if matches
    const todayStr = getTodayDateString();
    await CalendarRepository.markCompleted(todayStr, savedLog.id);

    Alert.alert(
      '🔥 WORKOUT CRUSHED!',
      `Logged ${completedSetsList.length} sets with ${Math.round(totalVolume)} kg total volume in ${durationMinutes} mins.${
        prCount > 0 ? `\n🏆 ${prCount} NEW PERSONAL RECORD(S)!` : ''
      }`,
      [{ text: 'VIEW SUMMARY', onPress: () => navigation.navigate('WorkoutsLibrary') }]
    );
  };

  const formatElapsed = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  const cycleSetType = (exIndex: number, setIndex: number) => {
    const types: SetType[] = ['N', 'W', 'D', 'F'];
    const current = activeExercises[exIndex].sets[setIndex].setType;
    const nextIdx = (types.indexOf(current) + 1) % types.length;
    const updated = [...activeExercises];
    updated[exIndex].sets[setIndex].setType = types[nextIdx];
    setActiveExercises(updated);
  };

  return (
    <View style={styles.container}>
      {/* Live Gym Top Bar */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.workoutTitleText}>{workoutName}</Text>
          <Text style={styles.elapsedTimerText}>⏱ {formatElapsed(elapsedSeconds)}</Text>
        </View>

        <View style={styles.topBarActions}>
          <TouchableOpacity
            style={styles.quickToolBtn}
            onPress={() => setPlateCalcVisible(true)}
            activeOpacity={0.8}
          >
            <Disc size={18} color={Colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickToolBtn}
            onPress={() => setRestTimerVisible(true)}
            activeOpacity={0.8}
          >
            <Timer size={18} color={Colors.primary} />
          </TouchableOpacity>
          <Button title="FINISH" size="sm" variant="primary" onPress={handleFinishWorkout} />
        </View>
      </View>

      <ScrollView style={styles.scrollList} contentContainerStyle={styles.scrollContent}>
        {activeExercises.map((exItem, exIdx) => (
          <Card key={exIdx} style={styles.exerciseCard}>
            {/* Exercise Header with Trainerize-style Swap Button */}
            <View style={styles.exerciseHeader}>
              <View style={styles.exTitleContainer}>
                <Text style={styles.exNameText}>{exItem.exercise.name}</Text>
                <Text style={styles.exCategoryText}>
                  {exItem.exercise.category} • {exItem.exercise.equipment}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.swapBtn}
                onPress={() => {
                  setSwapTargetIndex(exIdx);
                  setSwapModalVisible(true);
                }}
              >
                <RefreshCw size={14} color={Colors.primary} />
                <Text style={styles.swapBtnText}>SWAP</Text>
              </TouchableOpacity>
            </View>

            {/* Set Table Headers */}
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.colHeader, styles.colSet]}>SET</Text>
              <Text style={[styles.colHeader, styles.colPrev]}>PREVIOUS</Text>
              <Text style={[styles.colHeader, styles.colKg]}>KG</Text>
              <Text style={[styles.colHeader, styles.colReps]}>REPS</Text>
              <Text style={[styles.colHeader, styles.colCheck]}>DONE</Text>
            </View>

            {/* Set Rows */}
            {exItem.sets.map((set, setIdx) => (
              <View
                key={setIdx}
                style={[styles.setRow, set.isCompleted && styles.setRowCompleted]}
              >
                {/* Set Tag Type Button (N, W, D, F) */}
                <TouchableOpacity
                  style={styles.setTagBtn}
                  onPress={() => cycleSetType(exIdx, setIdx)}
                >
                  <SetTypeBadge type={set.setType} size="sm" />
                  <Text style={styles.setNumText}>{set.setNumber}</Text>
                </TouchableOpacity>

                {/* Previous Performance Ghost */}
                <Text style={styles.prevText}>
                  {set.previousWeight && set.previousReps
                    ? `${set.previousWeight}kg × ${set.previousReps}`
                    : '—'}
                </Text>

                {/* Weight Input */}
                <TextInput
                  style={[styles.numericInput, set.isCompleted && styles.inputCompleted]}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                  value={set.weight}
                  onChangeText={(val) => {
                    const updated = [...activeExercises];
                    updated[exIdx].sets[setIdx].weight = val;
                    setActiveExercises(updated);
                  }}
                />

                {/* Reps Input */}
                <TextInput
                  style={[styles.numericInput, set.isCompleted && styles.inputCompleted]}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                  value={set.reps}
                  onChangeText={(val) => {
                    const updated = [...activeExercises];
                    updated[exIdx].sets[setIdx].reps = val;
                    setActiveExercises(updated);
                  }}
                />

                {/* Completion Checkbox */}
                <TouchableOpacity
                  style={[styles.checkBtn, set.isCompleted && styles.checkBtnCompleted]}
                  onPress={() => handleToggleSetComplete(exIdx, setIdx)}
                >
                  {set.isCompleted ? <Check size={16} color="#000000" /> : null}
                </TouchableOpacity>
              </View>
            ))}

            {/* Exercise Row Actions */}
            <View style={styles.exActionRow}>
              <TouchableOpacity style={styles.addSetBtn} onPress={() => handleAddSet(exIdx)}>
                <Plus size={14} color={Colors.primary} />
                <Text style={styles.addSetText}>ADD SET</Text>
              </TouchableOpacity>
            </View>
          </Card>
        ))}

        <Button
          title="ADD EXERCISE"
          variant="secondary"
          size="md"
          icon={<Plus size={16} color={Colors.text} />}
          onPress={() => setAddExModalVisible(true)}
          style={{ marginTop: 8 }}
        />
      </ScrollView>

      {/* Rest Timer Modal */}
      <RestTimerModal
        visible={restTimerVisible}
        onClose={() => setRestTimerVisible(false)}
        initialSeconds={currentRestSec}
      />

      {/* Plate Calculator Modal */}
      <PlateCalculatorModal
        visible={plateCalcVisible}
        onClose={() => setPlateCalcVisible(false)}
        targetWeight={targetPlateWeight}
      />

      {/* Swap Exercise Modal */}
      <SwapExerciseModal
        visible={swapModalVisible}
        onClose={() => setSwapModalVisible(false)}
        currentExercise={swapTargetIndex !== null ? activeExercises[swapTargetIndex]?.exercise : undefined}
        onSelectSwap={handleSwapExercise}
      />

      {/* PR Celebration Modal */}
      {prDetails ? (
        <PRCelebrationModal
          visible={prModalVisible}
          onClose={() => setPrModalVisible(false)}
          exerciseName={prDetails.exerciseName}
          prType={prDetails.prType}
          value={prDetails.value}
          weight={prDetails.weight}
          reps={prDetails.reps}
        />
      ) : null}

      {/* Add Exercise Modal */}
      <Modal visible={addExModalVisible} transparent animationType="slide" onRequestClose={() => setAddExModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>ADD EXERCISE TO WORKOUT</Text>
              <TouchableOpacity onPress={() => setAddExModalVisible(false)}>
                <X size={22} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <FlatList
              data={allExercises}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ gap: 8, paddingBottom: 30 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.pickerItem}
                  onPress={() => handleAddExerciseToWorkout(item)}
                >
                  <View>
                    <Text style={styles.pickerItemName}>{item.name}</Text>
                    <Text style={styles.pickerItemSub}>
                      {item.category} • {item.equipment}
                    </Text>
                  </View>
                  <Plus size={18} color={Colors.primary} />
                </TouchableOpacity>
              )}
            />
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
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  workoutTitleText: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
  },
  elapsedTimerText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 2,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickToolBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  scrollList: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  exerciseCard: {
    padding: 14,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  exTitleContainer: {
    flex: 1,
  },
  exNameText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  exCategoryText: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  swapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 59, 48, 0.15)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  swapBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
    marginBottom: 8,
  },
  colHeader: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  colSet: {
    width: 50,
  },
  colPrev: {
    flex: 1.2,
  },
  colKg: {
    flex: 1,
  },
  colReps: {
    flex: 1,
  },
  colCheck: {
    width: 36,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: 6,
  },
  setRowCompleted: {
    opacity: 0.9,
  },
  setTagBtn: {
    width: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  setNumText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
  },
  prevText: {
    flex: 1.2,
    fontSize: 11,
    color: Colors.textSecondary,
    textAlign: 'center',
    fontWeight: '600',
  },
  numericInput: {
    flex: 1,
    backgroundColor: Colors.inputBg,
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 8,
    color: Colors.text,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  inputCompleted: {
    backgroundColor: 'rgba(48, 209, 88, 0.1)',
    borderColor: 'rgba(48, 209, 88, 0.3)',
  },
  checkBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnCompleted: {
    backgroundColor: Colors.success,
    borderColor: Colors.success,
  },
  exActionRow: {
    flexDirection: 'row',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  addSetText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    height: '75%',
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
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.cardElevated,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  pickerItemName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  pickerItemSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
