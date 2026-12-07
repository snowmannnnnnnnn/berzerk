import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Modal,
  FlatList,
  Vibration,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Plus,
  Trash2,
  Timer,
  Disc,
  RefreshCw,
  X,
  FileText,
  ChevronLeft,
  Award,
  Flame,
  ClipboardPaste,
  Check,
} from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { RestBar } from '../components/RestBar';
import { RestTimerModal } from '../components/RestTimerModal';
import { PlateCalculatorModal } from '../components/PlateCalculatorModal';
import { SwapExerciseModal } from '../components/SwapExerciseModal';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { PRRepository } from '../database/repositories/prRepository';
import { CycleRepository } from '../database/repositories/cycleRepository';
import { calculate1RM, calculateSetVolume, formatVolume } from '../utils/prCalculator';
import { formatCountdown, getMinWorkingReps, resolveRestSeconds } from '../utils/restRules';
import { syncBerzerkWidgets } from '../widgets/syncWidgets';
import { DeloadWindow, Exercise, RestRules, SetLog } from '../types';

interface ActiveSetItem {
  id: string;
  setNumber: number;
  weight: string;
  reps: string;
  targetRepsMin: number;
  targetRepsMax: number;
  targetRepsLabel: string;
  rpe: string;
  previousWeight?: number;
  previousReps?: number;
}

interface ActiveExerciseItem {
  routineExerciseId?: string;
  exercise: Exercise;
  model?: string;
  notes?: string;
  restSeconds: number;
  sets: ActiveSetItem[];
}

interface ActiveRestState {
  exIndex: number;
  endsAt: number;
  total: number;
}

export const ActiveWorkoutScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  const routineId: string | undefined = route.params?.routineId;
  const workoutLogId: string | undefined = route.params?.workoutLogId;

  const [workoutName, setWorkoutName] = useState('Freestyle Lift');
  const [activeExercises, setActiveExercises] = useState<ActiveExerciseItem[]>([]);
  const [startTime] = useState<string>(new Date().toISOString());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restRules, setRestRules] = useState<RestRules | undefined>(undefined);
  const [activeDeload, setActiveDeload] = useState<DeloadWindow | null>(null);
  const [hasSessionEdits, setHasSessionEdits] = useState(false);
  const [pastedExerciseIndex, setPastedExerciseIndex] = useState<number | null>(null);

  // Shared Rest Countdown (only starts on manual tap)
  const [activeRest, setActiveRest] = useState<ActiveRestState | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const vibratedForEndsAtRef = useRef<number | null>(null);
  const [restModalVisible, setRestModalVisible] = useState(false);

  // Tools & Modals
  const [plateCalcVisible, setPlateCalcVisible] = useState(false);
  const [targetPlateWeight] = useState(100);
  const [swapModalVisible, setSwapModalVisible] = useState(false);
  const [swapTargetIndex, setSwapTargetIndex] = useState<number | null>(null);
  const [notesModalData, setNotesModalData] = useState<{ title: string; notes: string } | null>(null);
  const [addExModalVisible, setAddExModalVisible] = useState(false);
  const [exSearch, setExSearch] = useState('');
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);

  // Finish & Alerts
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [finishSummary, setFinishSummary] = useState<{
    setsCount: number;
    totalVolume: number;
    durationMinutes: number;
    prCount: number;
    savedToPlan: boolean;
  } | null>(null);

  useEffect(() => {
    loadInitialData();
  }, [routineId, workoutLogId]);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((sec) => sec + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!activeRest) return;
    setNowMs(Date.now());
    const id = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= activeRest.endsAt && vibratedForEndsAtRef.current !== activeRest.endsAt) {
        vibratedForEndsAtRef.current = activeRest.endsAt;
        if (Platform.OS !== 'web') {
          Vibration.vibrate([0, 450, 180, 450]);
        }
      }
    }, 500);
    return () => clearInterval(id);
  }, [activeRest]);

  const loadInitialData = async () => {
    const [all, rules, deload] = await Promise.all([
      ExerciseRepository.getAll(),
      CycleRepository.getRestRules(),
      CycleRepository.getActiveDeload(),
    ]);
    setAllExercises(all);
    setRestRules(rules);
    setActiveDeload(deload);

    if (routineId) {
      const routine = await RoutineRepository.getById(routineId);
      if (routine) {
        setWorkoutName(routine.name);

        const loadedItems: ActiveExerciseItem[] = [];
        for (const re of routine.exercises || []) {
          if (!re.exercise) continue;

          const prevSets = await WorkoutLogRepository.getPreviousSetsForExercise(re.exercise.id);

          // Working sets only — strip any warm-ups
          const existingWorking = (re.sets || []).filter((s) => s.setType !== 'W');
          let rawSets =
            existingWorking.length > 0
              ? existingWorking.map((s, idx) => ({
                  setNumber: idx + 1,
                  repsMin: s.repsMin,
                  repsMax: s.repsMax,
                }))
              : Array.from({ length: Math.max(1, re.targetSets || 3) }, (_, i) => ({
                  setNumber: i + 1,
                  repsMin: re.targetRepsMin || 8,
                  repsMax: re.targetRepsMax || 12,
                }));

          if (deload) {
            const keepCount = Math.max(1, Math.round(rawSets.length * deload.setsMultiplier));
            rawSets = rawSets.slice(0, keepCount).map((s, idx) => ({
              ...s,
              setNumber: idx + 1,
            }));
          }

          const sets: ActiveSetItem[] = rawSets.map((s, idx) => {
            const prevSet = prevSets[idx];
            const label = s.repsMin === s.repsMax ? String(s.repsMin) : `${s.repsMin}-${s.repsMax}`;

            return {
              id: `temp_${re.exercise!.id}_${idx + 1}_${Date.now()}`,
              setNumber: idx + 1,
              weight: '',
              reps: '',
              targetRepsMin: s.repsMin,
              targetRepsMax: s.repsMax,
              targetRepsLabel: label,
              rpe: String(re.targetRpe || 8),
              previousWeight: prevSet?.weight,
              previousReps: prevSet?.reps,
            };
          });

          const resolvedRest = resolveRestSeconds({
            explicitRestSeconds: re.restSeconds,
            workingSetsMinReps: getMinWorkingReps(
              rawSets.map((s) => ({ setType: 'N', repsMin: s.repsMin })),
              re.targetRepsMin
            ),
            restRules: rules,
          });

          loadedItems.push({
            routineExerciseId: re.id,
            exercise: re.exercise,
            model: re.model,
            notes: re.notes,
            restSeconds: resolvedRest,
            sets,
          });
        }
        setActiveExercises(loadedItems);
        return;
      }
    }

    // Repeating a past freestyle log ("Do this workout today")
    if (workoutLogId) {
      const log = await WorkoutLogRepository.getById(workoutLogId);
      if (log) {
        setWorkoutName(log.name);
        const exMap = new Map(all.map((e) => [e.id, e]));
        const grouped: { exercise: Exercise; logSets: SetLog[] }[] = [];
        const byId = new Map<string, { exercise: Exercise; logSets: SetLog[] }>();

        for (const s of log.sets || []) {
          const ex = exMap.get(s.exerciseId);
          if (!ex) continue;
          let entry = byId.get(s.exerciseId);
          if (!entry) {
            entry = { exercise: ex, logSets: [] };
            byId.set(s.exerciseId, entry);
            grouped.push(entry);
          }
          entry.logSets.push(s);
        }

        const loadedItems: ActiveExerciseItem[] = grouped.map((g) => {
          const minReps = Math.min(...g.logSets.map((s) => Math.max(1, s.reps)));
          const rest = resolveRestSeconds({ workingSetsMinReps: minReps, restRules: rules });
          return {
            exercise: g.exercise,
            restSeconds: rest,
            sets: g.logSets.map((ls, idx) => ({
              id: `temp_${g.exercise.id}_${idx + 1}_${Date.now()}`,
              setNumber: idx + 1,
              weight: '',
              reps: '',
              targetRepsMin: ls.reps || 8,
              targetRepsMax: ls.reps || 12,
              targetRepsLabel: String(ls.reps || 8),
              rpe: '8',
              previousWeight: ls.weight,
              previousReps: ls.reps,
            })),
          };
        });
        setActiveExercises(loadedItems);
      }
    }
  };

  // Shared rest timer helpers
  const startRest = (exIndex: number, secondsOverride?: number) => {
    const duration = secondsOverride ?? activeExercises[exIndex]?.restSeconds ?? 90;
    const now = Date.now();
    vibratedForEndsAtRef.current = null;
    setNowMs(now);
    setActiveRest({
      exIndex,
      endsAt: now + duration * 1000,
      total: duration,
    });
  };

  const adjustRest = (deltaSec: number) => {
    if (!activeRest) return;
    const now = Date.now();
    const currentRem = Math.max(0, Math.ceil((activeRest.endsAt - now) / 1000));
    const nextRem = Math.max(5, currentRem + deltaSec);
    vibratedForEndsAtRef.current = null;
    setNowMs(now);
    setActiveRest({
      ...activeRest,
      endsAt: now + nextRem * 1000,
      total: Math.max(activeRest.total, nextRem),
    });
  };

  const stopRest = () => {
    vibratedForEndsAtRef.current = null;
    setActiveRest(null);
  };

  const getRemainingForExercise = (exIndex: number): number | null => {
    if (!activeRest || activeRest.exIndex !== exIndex) return null;
    return Math.max(0, Math.ceil((activeRest.endsAt - nowMs) / 1000));
  };

  const globalRemaining: number | null = activeRest
    ? Math.max(0, Math.ceil((activeRest.endsAt - nowMs) / 1000))
    : null;

  const handleChangeRestDuration = async (exIndex: number, newSeconds: number) => {
    const clean = Math.max(15, Math.round(newSeconds));
    const updated = [...activeExercises];
    const item = updated[exIndex];
    if (!item) return;
    item.restSeconds = clean;
    setActiveExercises(updated);

    if (item.routineExerciseId) {
      await RoutineRepository.updateRestSeconds(item.routineExerciseId, clean);
    }
  };

  const handlePastePrevious = (exIndex: number) => {
    const updated = [...activeExercises];
    const exItem = updated[exIndex];
    let anyPasted = false;

    exItem.sets = exItem.sets.map((s) => {
      if (s.previousReps !== undefined && s.previousReps > 0) {
        anyPasted = true;
        const w = s.previousWeight ?? 0;
        const scaledW =
          activeDeload && w > 0 ? Math.round(w * activeDeload.weightMultiplier * 2) / 2 : w;
        return {
          ...s,
          reps: String(s.previousReps),
          weight: scaledW > 0 ? String(scaledW) : s.weight,
        };
      }
      return s;
    });

    if (anyPasted) {
      setActiveExercises(updated);
      setPastedExerciseIndex(exIndex);
      setTimeout(() => {
        setPastedExerciseIndex((prev) => (prev === exIndex ? null : prev));
      }, 1500);
    }
  };

  const handleAddSet = (exIndex: number) => {
    const updated = [...activeExercises];
    const currentSets = updated[exIndex].sets;
    const lastSet = currentSets[currentSets.length - 1];

    currentSets.push({
      id: `temp_${updated[exIndex].exercise.id}_${currentSets.length + 1}_${Date.now()}`,
      setNumber: currentSets.length + 1,
      weight: '',
      reps: '',
      targetRepsMin: lastSet ? lastSet.targetRepsMin : 8,
      targetRepsMax: lastSet ? lastSet.targetRepsMax : 12,
      targetRepsLabel: lastSet ? lastSet.targetRepsLabel : '8-12',
      rpe: '8',
    });
    setActiveExercises(updated);
    setHasSessionEdits(true);
  };

  const handleRemoveSet = (exIndex: number, setIndex: number) => {
    const updated = [...activeExercises];
    if (updated[exIndex].sets.length <= 1) return;
    updated[exIndex].sets = updated[exIndex].sets.filter((_, i) => i !== setIndex);
    updated[exIndex].sets.forEach((s, idx) => {
      s.setNumber = idx + 1;
    });
    setActiveExercises(updated);
    setHasSessionEdits(true);
  };

  const handleSwapExercise = async (newExercise: Exercise) => {
    if (swapTargetIndex === null) return;
    const prevSets = await WorkoutLogRepository.getPreviousSetsForExercise(newExercise.id);
    const updated = [...activeExercises];
    const target = updated[swapTargetIndex];

    const workingMin = getMinWorkingReps(
      target.sets.map((s) => ({ setType: 'N', repsMin: s.targetRepsMin })),
      10
    );
    const newRest = resolveRestSeconds({
      workingSetsMinReps: workingMin,
      restRules,
    });

    updated[swapTargetIndex] = {
      ...target,
      exercise: newExercise,
      restSeconds: newRest,
      sets: target.sets.map((s, idx) => ({
        ...s,
        weight: '',
        reps: '',
        previousWeight: prevSets[idx]?.weight,
        previousReps: prevSets[idx]?.reps,
      })),
    };

    setActiveExercises(updated);
    setSwapTargetIndex(null);
    setHasSessionEdits(true);
  };

  const handleAddExerciseToWorkout = async (exercise: Exercise) => {
    const prevSets = await WorkoutLogRepository.getPreviousSetsForExercise(exercise.id);
    const defaultRest = resolveRestSeconds({ workingSetsMinReps: 10, restRules });
    const sets: ActiveSetItem[] = [1, 2, 3].map((num, idx) => ({
      id: `temp_${exercise.id}_${num}_${Date.now()}`,
      setNumber: num,
      weight: '',
      reps: '',
      targetRepsMin: 8,
      targetRepsMax: 12,
      targetRepsLabel: '8-12',
      rpe: '8',
      previousWeight: prevSets[idx]?.weight,
      previousReps: prevSets[idx]?.reps,
    }));

    setActiveExercises((prev) => [
      ...prev,
      {
        exercise,
        restSeconds: defaultRest,
        sets,
      },
    ]);
    setAddExModalVisible(false);
    setExSearch('');
    setHasSessionEdits(true);
  };

  const handleFinishWorkout = async () => {
    setErrorBanner(null);
    const loggedSets: Omit<SetLog, 'id' | 'workoutLogId'>[] = [];
    let totalVolume = 0;
    let prCount = 0;

    for (const ex of activeExercises) {
      let loggedSetNum = 0;
      for (const s of ex.sets) {
        const reps = parseInt(s.reps, 10) || 0;
        if (reps <= 0) continue;

        loggedSetNum++;
        const weight = parseFloat(s.weight) || 0;
        const e1rm = calculate1RM(weight, reps);
        totalVolume += calculateSetVolume(weight, reps);

        let isPr = false;
        let prType: SetLog['prType'];
        if (weight > 0) {
          const prCheck = await PRRepository.checkAndRecordPR(ex.exercise.id, weight, reps, e1rm);
          if (prCheck.isPR && prCheck.prType) {
            isPr = true;
            prType = prCheck.prType;
            prCount++;
          }
        }

        loggedSets.push({
          exerciseId: ex.exercise.id,
          setNumber: loggedSetNum,
          setType: 'N',
          weight,
          reps,
          rpe: parseFloat(s.rpe) || undefined,
          isCompleted: true,
          estimatedOneRepMax: e1rm,
          isPr,
          prType,
        });
      }
    }

    if (loggedSets.length === 0) {
      setErrorBanner('Enter reps for at least one set before finishing.');
      return;
    }

    const durationMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    const now = new Date().toISOString();

    await WorkoutLogRepository.save({
      routineId,
      name: workoutName,
      startTime,
      endTime: now,
      durationMinutes,
      totalVolume,
      totalSets: loggedSets.length,
      prCount,
      notes: '',
      rating: 5,
      sets: loggedSets,
    });

    if (routineId) {
      await CycleRepository.advanceIfNextUp(routineId);
    }
    syncBerzerkWidgets().catch(() => {});
    stopRest();

    setFinishSummary({
      setsCount: loggedSets.length,
      totalVolume,
      durationMinutes,
      prCount,
      savedToPlan: false,
    });
  };

  const handleSaveSessionToPlan = async () => {
    if (!routineId || !finishSummary) return;
    await RoutineRepository.saveSessionAsRoutine(
      routineId,
      activeExercises.map((ex) => ({
        exerciseId: ex.exercise.id,
        restSeconds: ex.restSeconds,
        model: ex.model,
        notes: ex.notes,
        sets: ex.sets.map((s) => ({
          setType: 'N',
          repsMin: s.targetRepsMin,
          repsMax: s.targetRepsMax,
        })),
      }))
    );
    setFinishSummary({ ...finishSummary, savedToPlan: true });
  };

  const buildExerciseSubtitle = (exItem: ActiveExerciseItem) => {
    const repParts = exItem.sets.slice(0, 4).map((s) => s.targetRepsLabel);
    const repsStr = `${exItem.sets.length} set${exItem.sets.length === 1 ? '' : 's'} × (${repParts.join(', ')}${
      exItem.sets.length > 4 ? ', …' : ''
    })`;
    return exItem.model ? `${repsStr} · ${exItem.model}` : repsStr;
  };

  const filteredAddExercises = allExercises.filter(
    (e) =>
      e.name.toLowerCase().includes(exSearch.toLowerCase()) ||
      e.category.toLowerCase().includes(exSearch.toLowerCase())
  );

  const liveSessionVolume = useMemo(() => {
    let total = 0;
    for (const ex of activeExercises) {
      for (const s of ex.sets) {
        const reps = parseInt(s.reps, 10) || 0;
        const weight = parseFloat(s.weight) || 0;
        if (reps > 0 && weight > 0) {
          total += calculateSetVolume(weight, reps);
        }
      }
    }
    return total;
  }, [activeExercises]);

  const modalExerciseIndex = activeRest ? activeRest.exIndex : 0;
  const modalExercise = activeExercises[modalExerciseIndex];
  const cardMinHeight = Math.max(380, Math.round(windowHeight * 0.66));

  return (
    <View style={styles.container}>
      {/* Top Bar with iPhone 16 Pro Safe Area */}
      <View style={[styles.topBar, { paddingTop: Math.max(14, insets.top + 8) }]}>
        <View style={styles.topBarLeft}>
          <TouchableOpacity style={styles.backIconBtn} onPress={() => navigation.goBack()}>
            <ChevronLeft size={20} color={Colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <View style={styles.titleRow}>
              <Text style={styles.workoutTitleText} numberOfLines={1}>
                {workoutName}
              </Text>
              {activeDeload ? <Badge label="DELOAD" variant="warning" size="sm" /> : null}
            </View>
            <View style={styles.topMetaRow}>
              <Text style={styles.elapsedTimerText}>⏱ {formatCountdown(elapsedSeconds)}</Text>
              <View style={styles.liveVolPill}>
                <Text style={styles.liveVolText}>Vol {formatVolume(liveSessionVolume)}</Text>
              </View>
            </View>
          </View>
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
            style={[styles.quickToolBtn, globalRemaining !== null && globalRemaining > 0 && styles.timerBtnLive]}
            onPress={() => setRestModalVisible(true)}
            activeOpacity={0.8}
          >
            <Timer size={18} color={Colors.primary} />
            {globalRemaining !== null && globalRemaining > 0 ? (
              <Text style={styles.topRestCountdown}>{formatCountdown(globalRemaining)}</Text>
            ) : null}
          </TouchableOpacity>
          <Button title="FINISH" size="sm" variant="primary" onPress={handleFinishWorkout} />
        </View>
      </View>

      {errorBanner ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{errorBanner}</Text>
          <TouchableOpacity onPress={() => setErrorBanner(null)}>
            <X size={16} color={Colors.danger} />
          </TouchableOpacity>
        </View>
      ) : null}

      <ScrollView
        style={styles.scrollList}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(40, insets.bottom + 24) }]}
      >
        {activeExercises.map((exItem, exIdx) => {
          const noteBody = [exItem.notes, exItem.exercise.instructions].filter(Boolean).join('\n\n');
          const hasPrevious = exItem.sets.some((s) => s.previousReps !== undefined && s.previousReps > 0);
          const justPasted = pastedExerciseIndex === exIdx;

          let exVolume = 0;
          let prevExVolume = 0;
          for (const s of exItem.sets) {
            const reps = parseInt(s.reps, 10) || 0;
            const weight = parseFloat(s.weight) || 0;
            if (reps > 0 && weight > 0) {
              exVolume += calculateSetVolume(weight, reps);
            }
            if (s.previousReps && s.previousReps > 0 && s.previousWeight && s.previousWeight > 0) {
              prevExVolume += calculateSetVolume(s.previousWeight, s.previousReps);
            }
          }
          const volDelta = Math.round(exVolume - prevExVolume);

          return (
            <Card key={exIdx} style={{ ...styles.exerciseCard, minHeight: cardMinHeight }}>
              {/* Exercise Header */}
              <View style={styles.exerciseHeader}>
                <View style={styles.exTitleContainer}>
                  <Text style={styles.exNameText}>{exItem.exercise.name}</Text>
                  <Text style={styles.exMetaLine}>{buildExerciseSubtitle(exItem)}</Text>
                  <Text style={styles.exCategoryText}>
                    {exItem.exercise.category} • {exItem.exercise.equipment}
                  </Text>
                  <View style={styles.exVolumeRow}>
                    <Text style={styles.exVolumeText}>Vol: {formatVolume(exVolume)}</Text>
                    {exVolume > 0 && prevExVolume > 0 ? (
                      <Text
                        style={[
                          styles.exVolumeDelta,
                          volDelta >= 0 ? styles.exVolumeDeltaPos : styles.exVolumeDeltaNeg,
                        ]}
                      >
                        ({volDelta >= 0 ? `+${volDelta}` : volDelta} kg)
                      </Text>
                    ) : prevExVolume > 0 ? (
                      <Text style={styles.exVolumePrev}>Prev: {formatVolume(prevExVolume)}</Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.exHeaderActions}>
                  <TouchableOpacity
                    style={[
                      styles.iconActionBtn,
                      !hasPrevious && styles.iconActionBtnDisabled,
                      justPasted && styles.iconActionBtnSuccess,
                    ]}
                    disabled={!hasPrevious}
                    onPress={() => handlePastePrevious(exIdx)}
                    accessibilityLabel="Paste previous workout numbers"
                  >
                    {justPasted ? (
                      <Check size={16} color={Colors.success} />
                    ) : (
                      <ClipboardPaste size={16} color={hasPrevious ? Colors.primary : Colors.textDisabled} />
                    )}
                  </TouchableOpacity>

                  {noteBody ? (
                    <TouchableOpacity
                      style={styles.iconActionBtn}
                      onPress={() => setNotesModalData({ title: exItem.exercise.name, notes: noteBody })}
                    >
                      <FileText size={16} color={Colors.sky} />
                    </TouchableOpacity>
                  ) : null}

                  <TouchableOpacity
                    style={styles.iconActionBtn}
                    onPress={() => {
                      setSwapTargetIndex(exIdx);
                      setSwapModalVisible(true);
                    }}
                  >
                    <RefreshCw size={15} color={Colors.primary} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Trainerize-style Per-Exercise Rest Bar */}
              <RestBar
                restSeconds={exItem.restSeconds}
                remaining={getRemainingForExercise(exIdx)}
                total={activeRest?.exIndex === exIdx ? activeRest.total : exItem.restSeconds}
                onStart={() => startRest(exIdx)}
                onAdjust={adjustRest}
                onStop={stopRest}
                onChangeDuration={(sec) => handleChangeRestDuration(exIdx, sec)}
              />

              {/* Set Table Headers: Set | Previous | Reps | Kg */}
              <View style={styles.tableHeaderRow}>
                <Text style={[styles.colHeader, styles.colSet]}>SET</Text>
                <Text style={[styles.colHeader, styles.colPrev]}>PREVIOUS</Text>
                <Text style={[styles.colHeader, styles.colReps]}>REPS</Text>
                <Text style={[styles.colHeader, styles.colKg]}>KG</Text>
              </View>

              {/* Spacious Working Set Rows */}
              <View style={styles.setsContainer}>
                {exItem.sets.map((set, setIdx) => (
                  <View key={set.id} style={styles.setRow}>
                    <Text style={styles.setNumText}>{set.setNumber}</Text>

                    <Text style={styles.prevText}>
                      {set.previousReps
                        ? `${set.previousReps} × ${set.previousWeight ?? 0} kg`
                        : '—'}
                    </Text>

                    <TextInput
                      style={styles.numericInput}
                      keyboardType="numeric"
                      placeholder={set.targetRepsLabel}
                      placeholderTextColor={Colors.textMuted}
                      value={set.reps}
                      onChangeText={(val) => {
                        const updated = [...activeExercises];
                        updated[exIdx].sets[setIdx].reps = val;
                        setActiveExercises(updated);
                      }}
                    />

                    <TextInput
                      style={styles.numericInput}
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
                  </View>
                ))}
              </View>

              {/* Exercise Footer Actions */}
              <View style={styles.exActionRow}>
                <TouchableOpacity style={styles.addSetBtn} onPress={() => handleAddSet(exIdx)}>
                  <Plus size={15} color={Colors.primary} />
                  <Text style={styles.addSetText}>Add new set</Text>
                </TouchableOpacity>
                {exItem.sets.length > 1 ? (
                  <TouchableOpacity
                    style={styles.removeSetBtn}
                    onPress={() => handleRemoveSet(exIdx, exItem.sets.length - 1)}
                  >
                    <Trash2 size={14} color={Colors.textMuted} />
                    <Text style={styles.removeSetText}>Remove last</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </Card>
          );
        })}

        <Button
          title="ADD EXERCISE"
          variant="secondary"
          size="md"
          icon={<Plus size={16} color={Colors.text} />}
          onPress={() => setAddExModalVisible(true)}
          style={{ marginTop: 4 }}
        />
      </ScrollView>

      {/* Rest Timer Modal */}
      <RestTimerModal
        visible={restModalVisible}
        onClose={() => setRestModalVisible(false)}
        remaining={globalRemaining}
        total={activeRest?.total || modalExercise?.restSeconds || 90}
        exerciseName={modalExercise?.exercise.name}
        defaultSeconds={modalExercise?.restSeconds || 90}
        onStart={(sec) => startRest(modalExerciseIndex, sec)}
        onAdjust={adjustRest}
        onStop={stopRest}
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

      {/* Exercise Notes Modal */}
      <Modal
        visible={notesModalData !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setNotesModalData(null)}
      >
        <View style={styles.centerOverlay}>
          <View style={styles.notesCard}>
            <View style={styles.modalHeader}>
              <View style={styles.titleRow}>
                <FileText size={18} color={Colors.sky} />
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {notesModalData?.title}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setNotesModalData(null)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 300 }}>
              <Text style={styles.notesBody}>{notesModalData?.notes}</Text>
            </ScrollView>
            <Button title="Close" variant="primary" size="sm" onPress={() => setNotesModalData(null)} />
          </View>
        </View>
      </Modal>

      {/* Finish Workout Summary Modal */}
      <Modal visible={finishSummary !== null} transparent animationType="fade">
        <View style={styles.centerOverlay}>
          <View style={styles.finishCard}>
            <View style={styles.finishIconCircle}>
              <Flame size={28} color={Colors.buttonText} />
            </View>
            <Text style={styles.finishTitle}>Workout Complete!</Text>
            <Text style={styles.finishSub}>{workoutName}</Text>

            <View style={styles.finishStatsRow}>
              <View style={styles.finishStatBox}>
                <Text style={styles.finishStatVal}>{finishSummary?.durationMinutes ?? 0}m</Text>
                <Text style={styles.finishStatLabel}>DURATION</Text>
              </View>
              <View style={styles.finishStatBox}>
                <Text style={styles.finishStatVal}>{finishSummary?.setsCount ?? 0}</Text>
                <Text style={styles.finishStatLabel}>SETS</Text>
              </View>
              <View style={styles.finishStatBox}>
                <Text style={styles.finishStatVal}>{Math.round(finishSummary?.totalVolume ?? 0)}</Text>
                <Text style={styles.finishStatLabel}>KG VOL</Text>
              </View>
            </View>

            {finishSummary && finishSummary.prCount > 0 ? (
              <View style={styles.finishPrPill}>
                <Award size={15} color={Colors.gold} />
                <Text style={styles.finishPrText}>
                  {finishSummary.prCount} new Personal Record{finishSummary.prCount > 1 ? 's' : ''}!
                </Text>
              </View>
            ) : null}

            <Button
              title="Done"
              variant="primary"
              size="lg"
              onPress={() => {
                setFinishSummary(null);
                navigation.navigate('MainTabs', { screen: 'Home' });
              }}
              style={{ width: '100%' }}
            />

            {hasSessionEdits && routineId ? (
              <TouchableOpacity
                style={styles.savePlanLink}
                disabled={finishSummary?.savedToPlan}
                onPress={handleSaveSessionToPlan}
              >
                <Text style={styles.savePlanLinkText}>
                  {finishSummary?.savedToPlan ? 'Saved changes to plan ✓' : 'Save changes to plan'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Add Exercise Modal */}
      <Modal
        visible={addExModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAddExModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>ADD EXERCISE</Text>
              <TouchableOpacity onPress={() => setAddExModalVisible(false)}>
                <X size={22} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.searchInput}
              placeholder="Search exercises..."
              placeholderTextColor={Colors.textMuted}
              value={exSearch}
              onChangeText={setExSearch}
            />

            <FlatList
              data={filteredAddExercises}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ gap: 8, paddingBottom: 30 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.pickerItem}
                  onPress={() => handleAddExerciseToWorkout(item)}
                >
                  <View style={{ flex: 1 }}>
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
    paddingHorizontal: 14,
    paddingBottom: 12,
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
    gap: 8,
  },
  topBarLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  workoutTitleText: {
    fontSize: 17,
    fontWeight: '900',
    color: Colors.text,
    flexShrink: 1,
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 3,
  },
  elapsedTimerText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  liveVolPill: {
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    borderRadius: 8,
    paddingVertical: 2,
    paddingHorizontal: 7,
  },
  liveVolText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickToolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    padding: 8,
    borderRadius: 10,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  timerBtnLive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 10,
  },
  topRestCountdown: {
    fontSize: 12,
    fontWeight: '900',
    color: Colors.primary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 69, 58, 0.16)',
    borderBottomWidth: 1,
    borderBottomColor: Colors.danger,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.danger,
    flex: 1,
  },
  scrollList: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 18,
  },
  exerciseCard: {
    padding: 18,
    borderRadius: 22,
    justifyContent: 'space-between',
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
    gap: 8,
  },
  exTitleContainer: {
    flex: 1,
  },
  exNameText: {
    fontSize: 19,
    fontWeight: '900',
    color: Colors.text,
  },
  exMetaLine: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 3,
  },
  exCategoryText: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 3,
  },
  exVolumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  exVolumeText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.sky,
  },
  exVolumeDelta: {
    fontSize: 11,
    fontWeight: '800',
  },
  exVolumeDeltaPos: {
    color: Colors.success,
  },
  exVolumeDeltaNeg: {
    color: Colors.danger,
  },
  exVolumePrev: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  exHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActionBtnDisabled: {
    opacity: 0.4,
  },
  iconActionBtnSuccess: {
    borderColor: Colors.success,
    backgroundColor: Colors.successGlow,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
    marginBottom: 10,
    gap: 10,
  },
  colHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  colSet: {
    width: 34,
    textAlign: 'left',
  },
  colPrev: {
    flex: 1.35,
    textAlign: 'left',
  },
  colReps: {
    flex: 1,
  },
  colKg: {
    flex: 1,
  },
  setsContainer: {
    flex: 1,
    justifyContent: 'center',
    gap: 14,
    paddingVertical: 6,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  setNumText: {
    width: 34,
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  prevText: {
    flex: 1.35,
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  numericInput: {
    flex: 1,
    height: 46,
    backgroundColor: Colors.inputBg,
    borderRadius: 12,
    paddingHorizontal: 10,
    color: Colors.text,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  exActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  addSetText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
  removeSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  removeSetText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  centerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  notesCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 14,
  },
  notesBody: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
  },
  finishCard: {
    width: '100%',
    maxWidth: 370,
    backgroundColor: Colors.card,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    gap: 12,
  },
  finishIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.text,
  },
  finishSub: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  finishStatsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
    marginVertical: 6,
  },
  finishStatBox: {
    flex: 1,
    backgroundColor: Colors.cardElevated,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  finishStatVal: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.primary,
  },
  finishStatLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  finishPrPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.goldGlow,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  finishPrText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.gold,
  },
  savePlanLink: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  savePlanLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textDecorationLine: 'underline',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    height: '78%',
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    flexShrink: 1,
  },
  searchInput: {
    backgroundColor: Colors.inputBg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    fontSize: 14,
  },
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.cardElevated,
    padding: 12,
    borderRadius: 12,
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
