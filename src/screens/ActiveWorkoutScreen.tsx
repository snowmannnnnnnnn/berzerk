import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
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
  Keyboard,
  KeyboardAvoidingView,
  AppState,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Plus,
  Timer,
  Disc,
  RefreshCw,
  X,
  FileText,
  ChevronLeft,
  ClipboardPaste,
  Check,
  Undo2,
} from 'lucide-react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { getNestedRadius } from '../theme/radius';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { ElapsedClockText } from '../components/LiveClockText';
import { KeyboardDoneBar, useKeyboardHeight } from '../components/KeyboardDoneBar';
import { RestBar } from '../components/RestBar';
import { RestTimerModal } from '../components/RestTimerModal';
import { PlateCalculatorModal } from '../components/PlateCalculatorModal';
import { SwapExerciseModal } from '../components/SwapExerciseModal';
import { SwipeableSetRow } from '../components/SwipeableSetRow';
import { OnlineSearchFooter } from '../components/OnlineSearchFooter';
import { ExerciseHistoryPeekModal } from '../components/ExerciseHistoryPeekModal';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { ExercisePRHit, PRRepository } from '../database/repositories/prRepository';
import { CycleRepository } from '../database/repositories/cycleRepository';
import { calculate1RM, calculateSetVolume } from '../utils/prCalculator';
import {
  formatCountdown,
  formatElapsedTime,
  getMinWorkingReps,
  resolveRestSeconds,
} from '../utils/restRules';
import {
  ActiveWorkoutDraft,
  clearActiveWorkoutDraft,
  loadActiveWorkoutDraft,
  saveActiveWorkoutDraft,
  saveActiveWorkoutDraftAsync,
} from '../utils/activeWorkoutDraft';
import {
  cancelRestEndNotification,
  primeRestNotificationPermission,
  scheduleRestEndNotification,
} from '../utils/notifications';
import { subscribeForegroundTick } from '../utils/foregroundTicker';
import { filterAndRankExercises } from '../utils/exerciseSearch';
import { syncBerzerkWidgets } from '../widgets/syncWidgets';
import { endRestLiveActivity, syncWorkoutLiveActivity } from '../widgets/liveActivityManager';
import { DeloadWindow, Exercise, RestRules, SetLog } from '../types';
import { WorkoutSummaryData, WorkoutSummaryExercise } from './WorkoutSummaryScreen';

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

interface PendingSetUndo {
  exIndex: number;
  setIndex: number;
  exerciseId: string;
  exerciseName: string;
  removedSet: ActiveSetItem;
}

const PICKER_PAGE_SIZE = 40;

const generateSessionLogId = (startedAtMs: number): string =>
  `wlog_${startedAtMs}_${Math.random().toString(36).slice(2, 7)}`;

interface TopRestButtonProps {
  restEndsAt: number | null;
  iconColor: string;
  onPress: () => void;
  btnStyle: any;
  liveStyle: any;
  textStyle: any;
}

const TopRestButton: React.FC<TopRestButtonProps> = React.memo(
  ({ restEndsAt, iconColor, onPress, btnStyle, liveStyle, textStyle }) => {
    const computeRem = (endsAt: number | null) =>
      endsAt === null ? null : Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    const [remaining, setRemaining] = useState<number | null>(() => computeRem(restEndsAt));

    useEffect(() => {
      const initial = computeRem(restEndsAt);
      setRemaining(initial);
      if (restEndsAt === null || initial === 0) return;

      let unsub: (() => void) | null = null;
      const tick = () => {
        const next = computeRem(restEndsAt);
        setRemaining((prev) => (prev === next ? prev : next));
        if (next === 0 && unsub) {
          unsub();
          unsub = null;
        }
      };

      unsub = subscribeForegroundTick(tick);
      return () => {
        if (unsub) {
          unsub();
          unsub = null;
        }
      };
    }, [restEndsAt]);

    const isLive = remaining !== null && remaining > 0;
    return (
      <TouchableOpacity
        onPress={onPress}
        activeOpacity={0.8}
        style={[btnStyle, isLive && liveStyle]}
      >
        <Timer size={17} color={iconColor} />
        {isLive ? <Text style={textStyle}>{formatCountdown(remaining)}</Text> : null}
      </TouchableOpacity>
    );
  }
);

interface ExerciseCardProps {
  exItem: ActiveExerciseItem;
  exIdx: number;
  restEndsAt: number | null;
  restTotal: number;
  justPasted: boolean;
  colors: ThemeColors;
  styles: ReturnType<typeof createStyles>;
  onStartRest: (exIdx: number) => void;
  onAdjustRest: (deltaSec: number) => void;
  onStopRest: () => void;
  onChangeRestDuration: (exIdx: number, sec: number) => void;
  onPastePrevious: (exIdx: number) => void;
  onOpenNotes: (exIdx: number) => void;
  onOpenSwap: (exIdx: number) => void;
  onPeekExercise: (exIdx: number) => void;
  onUpdateSetField: (exIdx: number, setIdx: number, field: 'reps' | 'weight', val: string) => void;
  onAddSet: (exIdx: number) => void;
  onRemoveSet: (exIdx: number, setIdx: number) => void;
}

const ExerciseCard: React.FC<ExerciseCardProps> = React.memo(
  ({
    exItem,
    exIdx,
    restEndsAt,
    restTotal,
    justPasted,
    colors: Colors,
    styles,
    onStartRest,
    onAdjustRest,
    onStopRest,
    onChangeRestDuration,
    onPastePrevious,
    onOpenNotes,
    onOpenSwap,
    onPeekExercise,
    onUpdateSetField,
    onAddSet,
    onRemoveSet,
  }) => {
    const noteBody = useMemo(
      () => [exItem.notes, exItem.exercise.instructions].filter(Boolean).join('\n\n'),
      [exItem.notes, exItem.exercise.instructions]
    );
    const hasPrevious = useMemo(
      () => exItem.sets.some((s) => s.previousReps !== undefined && s.previousReps > 0),
      [exItem.sets]
    );

    const handleStart = useCallback(() => onStartRest(exIdx), [onStartRest, exIdx]);
    const handleChangeDur = useCallback(
      (sec: number) => onChangeRestDuration(exIdx, sec),
      [onChangeRestDuration, exIdx]
    );

    return (
      <Card style={styles.exerciseCard}>
        {/* Exercise Header */}
        <View style={styles.exerciseHeader}>
          <View style={styles.exTitleContainer}>
            <TouchableOpacity
              onPress={() => onPeekExercise(exIdx)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`View history for ${exItem.exercise.name}`}
            >
              <Text style={styles.exNameText}>{exItem.exercise.name}</Text>
            </TouchableOpacity>
            {exItem.model && !/^\d+\s*sets?/i.test(exItem.model.trim()) ? (
              <Text style={styles.exMetaLine}>{exItem.model.toUpperCase()}</Text>
            ) : null}
            <Text style={styles.exCategoryText}>
              {exItem.exercise.category} • {exItem.exercise.equipment}
            </Text>
            {exItem.exercise.personalNote ? (
              <TouchableOpacity
                style={styles.setupNoteChip}
                onPress={() => onOpenNotes(exIdx)}
                activeOpacity={0.75}
              >
                <Text style={styles.setupNoteChipText} numberOfLines={1}>
                  SETUP: {exItem.exercise.personalNote}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.exHeaderRightCol}>
            <View style={styles.exHeaderActions}>
              <TouchableOpacity
                style={[
                  styles.iconActionBtn,
                  !hasPrevious && styles.iconActionBtnDisabled,
                  justPasted && styles.iconActionBtnSuccess,
                ]}
                disabled={!hasPrevious}
                onPress={() => onPastePrevious(exIdx)}
                accessibilityLabel="Paste previous workout numbers"
              >
                {justPasted ? (
                  <Check size={16} color={Colors.success} />
                ) : (
                  <ClipboardPaste
                    size={16}
                    color={hasPrevious ? Colors.primary : Colors.textDisabled}
                  />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.iconActionBtn,
                  Boolean(exItem.exercise.personalNote) && styles.iconActionBtnSetup,
                ]}
                onPress={() => onOpenNotes(exIdx)}
                accessibilityLabel="Exercise setup and coaching notes"
              >
                <FileText
                  size={16}
                  color={
                    exItem.exercise.personalNote
                      ? Colors.primary
                      : noteBody
                      ? Colors.sky
                      : Colors.textSecondary
                  }
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.iconActionBtn}
                onPress={() => onOpenSwap(exIdx)}
              >
                <RefreshCw size={15} color={Colors.primary} />
              </TouchableOpacity>
            </View>
            {!hasPrevious ? (
              <Text style={styles.disabledActionHint}>No prev log yet</Text>
            ) : null}
          </View>
        </View>

        {/* Trainerize-style Per-Exercise Rest Bar */}
        <RestBar
          restSeconds={exItem.restSeconds}
          restEndsAt={restEndsAt}
          total={restTotal}
          onStart={handleStart}
          onAdjust={onAdjustRest}
          onStop={onStopRest}
          onChangeDuration={handleChangeDur}
        />

        {/* Set Table Headers: Set | Previous | Reps | Kg */}
        <View style={styles.tableHeaderRow}>
          <Text style={[styles.colHeader, styles.colSet]}>SET</Text>
          <Text style={[styles.colHeader, styles.colPrev]}>PREVIOUS</Text>
          <Text style={[styles.colHeader, styles.colReps]}>REPS</Text>
          <Text style={[styles.colHeader, styles.colKg]}>KG</Text>
        </View>

        {/* Spacious Working Set Rows (Swipe left to delete) */}
        <View style={styles.setsContainer}>
          {exItem.sets.map((set, setIdx) => (
            <SwipeableSetRow
              key={set.id}
              canDelete={exItem.sets.length > 1}
              onDelete={() => onRemoveSet(exIdx, setIdx)}
            >
              <View style={styles.setRow}>
                <Text style={styles.setNumText}>{set.setNumber}</Text>

                <Text style={styles.prevText}>
                  {set.previousReps
                    ? `${set.previousReps} × ${set.previousWeight ?? 0} kg`
                    : '—'}
                </Text>

                <TextInput
                  style={styles.numericInput}
                  keyboardType="number-pad"
                  placeholder={set.targetRepsLabel}
                  placeholderTextColor={Colors.textMuted}
                  value={set.reps}
                  onChangeText={(val) => onUpdateSetField(exIdx, setIdx, 'reps', val)}
                />

                <TextInput
                  style={styles.numericInput}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.textMuted}
                  value={set.weight}
                  onChangeText={(val) => onUpdateSetField(exIdx, setIdx, 'weight', val)}
                />
              </View>
            </SwipeableSetRow>
          ))}
        </View>

        {/* Exercise Footer Actions */}
        <View style={styles.exActionRow}>
          <TouchableOpacity style={styles.addSetBtn} onPress={() => onAddSet(exIdx)}>
            <Plus size={15} color={Colors.primary} />
            <Text style={styles.addSetText}>Add new set</Text>
          </TouchableOpacity>
          {exItem.sets.length > 1 ? (
            <Text style={styles.swipeDeleteHint}>Swipe set left to remove</Text>
          ) : null}
        </View>
      </Card>
    );
  }
);

export const ActiveWorkoutScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const routeRoutineId: string | undefined = route.params?.routineId;
  const routeWorkoutLogId: string | undefined = route.params?.workoutLogId;
  const routeResumeDraft: boolean = Boolean(route.params?.resumeDraft);

  const [activeRoutineId, setActiveRoutineId] = useState<string | undefined>(routeRoutineId);
  const [activeWorkoutLogId, setActiveWorkoutLogId] = useState<string | undefined>(routeWorkoutLogId);
  const [workoutName, setWorkoutName] = useState('Freestyle Lift');
  const [activeExercises, setActiveExercises] = useState<ActiveExerciseItem[]>([]);
  const [startedAtMs, setStartedAtMs] = useState<number>(() => Date.now());
  const [startTime, setStartTime] = useState<string>(() => new Date().toISOString());
  const [restRules, setRestRules] = useState<RestRules | undefined>(undefined);
  const [activeDeload, setActiveDeload] = useState<DeloadWindow | null>(null);
  const [hasSessionEdits, setHasSessionEdits] = useState(false);
  const [pastedExerciseIndex, setPastedExerciseIndex] = useState<number | null>(null);

  // Wall-clock Rest Countdown (only starts on manual tap; live display ticks are isolated in leaf components)
  const [activeRest, setActiveRest] = useState<ActiveRestState | null>(null);
  const vibratedForEndsAtRef = useRef<number | null>(null);
  const [restModalVisible, setRestModalVisible] = useState(false);

  // Draft & save idempotency lifecycle
  const sessionLogIdRef = useRef<string>(generateSessionLogId(Date.now()));
  const draftHydratedRef = useRef(false);
  const finishingRef = useRef(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const finishedOrDiscardedRef = useRef(false);
  const [leaveModalVisible, setLeaveModalVisible] = useState(false);
  const [draftConflict, setDraftConflict] = useState<ActiveWorkoutDraft | null>(null);

  // Swipe-to-delete Undo Toast
  const [pendingUndo, setPendingUndo] = useState<PendingSetUndo | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pasteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftDirtyRef = useRef(false);
  const prevAppStateRef = useRef(AppState.currentState);

  // Tools & Modals (lazy-loaded exercise catalog for battery efficiency)
  const [plateCalcVisible, setPlateCalcVisible] = useState(false);
  const [targetPlateWeight] = useState(100);
  const [swapModalVisible, setSwapModalVisible] = useState(false);
  const [swapTargetIndex, setSwapTargetIndex] = useState<number | null>(null);
  const [notesModalData, setNotesModalData] = useState<{
    exIdx: number;
    exerciseId: string;
    title: string;
    coachingNotes: string;
  } | null>(null);
  const [personalNoteDraft, setPersonalNoteDraft] = useState('');
  const [savingSetupNote, setSavingSetupNote] = useState(false);
  const [peekExercise, setPeekExercise] = useState<Exercise | null>(null);
  const [addExModalVisible, setAddExModalVisible] = useState(false);
  const [exSearch, setExSearch] = useState('');
  const [debouncedExSearch, setDebouncedExSearch] = useState('');
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [frequentExIds, setFrequentExIds] = useState<Set<string>>(new Set());
  const [pickerLimit, setPickerLimit] = useState(PICKER_PAGE_SIZE);

  // Finish & Alerts
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const statusToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep latest draft snapshot in a ref so AppState background listener can flush immediately
  const latestDraftRef = useRef<ActiveWorkoutDraft | null>(null);
  latestDraftRef.current = {
    version: 1,
    sessionLogId: sessionLogIdRef.current,
    startedAtMs,
    startTimeIso: startTime,
    routineId: activeRoutineId,
    workoutLogId: activeWorkoutLogId,
    workoutName,
    activeExercises,
    activeRest,
    hasSessionEdits,
    updatedAt: Date.now(),
  };

  const clearPendingUndo = useCallback(() => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setPendingUndo(null);
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current);
      if (statusToastTimerRef.current) clearTimeout(statusToastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    loadInitialData(false);
  }, [routeRoutineId, routeWorkoutLogId, routeResumeDraft]);

  const pushLiveActivity = useCallback(
    (
      restState: ActiveRestState | null,
      overrides?: {
        workoutName?: string;
        exercises?: ActiveExerciseItem[];
        startedAtMs?: number;
      }
    ) => {
      if (finishedOrDiscardedRef.current) return;
      const snapshot = latestDraftRef.current;
      const exList = overrides?.exercises ?? snapshot?.activeExercises ?? [];
      const wName = overrides?.workoutName ?? snapshot?.workoutName ?? 'Freestyle Lift';
      const wStart = overrides?.startedAtMs ?? snapshot?.startedAtMs ?? Date.now();
      const targetEx =
        (restState ? exList[restState.exIndex] : undefined) ??
        exList.find((ex) => ex.sets.some((s) => !(parseInt(s.reps, 10) > 0))) ??
        exList[0];

      const completedInEx = targetEx
        ? targetEx.sets.filter((s) => (parseInt(s.reps, 10) || 0) > 0).length
        : 0;
      const totalInEx = targetEx ? targetEx.sets.length : 0;
      const setLabel = targetEx
        ? `Set ${Math.min(totalInEx, completedInEx + (restState ? 0 : 1))}/${totalInEx}`
        : '';

      const now = Date.now();
      const resting = Boolean(restState && restState.endsAt > now);
      const restEndsAtMs = resting && restState ? restState.endsAt : 0;
      const restStartedAtMs =
        resting && restState ? restState.endsAt - restState.total * 1000 : 0;

      syncWorkoutLiveActivity({
        workoutName: wName,
        exerciseName: targetEx?.exercise.name || wName,
        setLabel,
        isResting: resting,
        restStartedAtMs,
        restEndsAtMs,
        workoutStartedAtMs: wStart,
      }).catch(() => {});
    },
    []
  );

  const activeRestRef = useRef<ActiveRestState | null>(null);
  activeRestRef.current = activeRest;
  const pushLiveActivityRef = useRef(pushLiveActivity);
  pushLiveActivityRef.current = pushLiveActivity;

  // One-shot foreground rest-end alarm (zero polling/re-renders on ActiveWorkoutScreen)
  useEffect(() => {
    if (!activeRest) return;

    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const handleRestExpired = () => {
      if (vibratedForEndsAtRef.current === activeRest.endsAt) return;
      vibratedForEndsAtRef.current = activeRest.endsAt;
      cancelRestEndNotification().catch(() => {});
      pushLiveActivityRef.current(null);
      if (AppState.currentState === 'active' && Platform.OS !== 'web') {
        Vibration.vibrate([0, 450, 180, 450]);
      }
    };

    const armIfForeground = () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      if (AppState.currentState !== 'active') return;
      const msLeft = activeRest.endsAt - Date.now();
      if (msLeft <= 0) {
        handleRestExpired();
      } else {
        timeoutId = setTimeout(handleRestExpired, msLeft + 50);
      }
    };

    armIfForeground();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        armIfForeground();
      } else if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    });

    return () => {
      sub.remove();
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [activeRest]);

  // Foreground/Background lifecycle:
  // - Leaving 'active': flush dirty draft once synchronously (prevents double-flush on inactive -> background)
  // - Entering 'background': schedule OS rest alert ONLY if a rest timer is actively counting down
  // - Returning to 'active': cancel any pending OS rest alert
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prevState = prevAppStateRef.current;
      prevAppStateRef.current = nextState;

      if (prevState !== 'active' && nextState === 'active') {
        cancelRestEndNotification().catch(() => {});
        return;
      }

      if (
        prevState === 'active' &&
        (nextState === 'background' || nextState === 'inactive') &&
        draftHydratedRef.current &&
        !finishedOrDiscardedRef.current &&
        draftDirtyRef.current &&
        latestDraftRef.current
      ) {
        draftDirtyRef.current = false;
        saveActiveWorkoutDraft({
          ...latestDraftRef.current,
          updatedAt: Date.now(),
        });
      }

      if (
        nextState === 'background' &&
        draftHydratedRef.current &&
        !finishedOrDiscardedRef.current &&
        latestDraftRef.current
      ) {
        const curRest = activeRestRef.current;
        if (curRest && curRest.endsAt > Date.now() + 2000) {
          const exName = latestDraftRef.current.activeExercises[curRest.exIndex]?.exercise.name;
          scheduleRestEndNotification(curRest.endsAt, exName).catch(() => {});
        } else {
          cancelRestEndNotification().catch(() => {});
        }
      }
    });
    return () => sub.remove();
  }, []);

  // Debounced async auto-save of dirty in-progress workout draft
  useEffect(() => {
    if (!draftHydratedRef.current || finishedOrDiscardedRef.current || !draftDirtyRef.current) return;
    if (activeExercises.length === 0 && !activeRoutineId && !activeWorkoutLogId) return;

    const timer = setTimeout(() => {
      if (latestDraftRef.current && !finishedOrDiscardedRef.current && draftDirtyRef.current) {
        draftDirtyRef.current = false;
        saveActiveWorkoutDraftAsync({
          ...latestDraftRef.current,
          updatedAt: Date.now(),
        });
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [activeExercises, activeRest, workoutName, hasSessionEdits, activeRoutineId, activeWorkoutLogId]);

  // Lazily load exercise catalog only when the Add Exercise modal is opened
  useEffect(() => {
    if (!addExModalVisible) return;
    setPickerLimit(PICKER_PAGE_SIZE);
    let cancelled = false;
    Promise.all([ExerciseRepository.getAll(), ExerciseRepository.getFrequentIds()]).then(
      ([list, freq]) => {
        if (!cancelled) {
          setAllExercises(list);
          setFrequentExIds(freq);
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [addExModalVisible]);

  // Light 80ms debounce for search typing
  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedExSearch(exSearch);
      setPickerLimit(PICKER_PAGE_SIZE);
    }, 80);
    return () => clearTimeout(id);
  }, [exSearch]);

  const hydrateFromDraft = (draft: ActiveWorkoutDraft) => {
    sessionLogIdRef.current = draft.sessionLogId || generateSessionLogId(draft.startedAtMs);
    setActiveRoutineId(draft.routineId);
    setActiveWorkoutLogId(draft.workoutLogId);
    setWorkoutName(draft.workoutName);
    setStartedAtMs(draft.startedAtMs);
    setStartTime(draft.startTimeIso);
    setActiveExercises(draft.activeExercises);
    setHasSessionEdits(Boolean(draft.hasSessionEdits));
    // Drop expired rest timer from restored draft to avoid stale buzz
    const validRest =
      draft.activeRest && draft.activeRest.endsAt > Date.now() ? draft.activeRest : null;
    setActiveRest(validRest);
    draftDirtyRef.current = false;
    draftHydratedRef.current = true;
    pushLiveActivity(validRest, {
      workoutName: draft.workoutName,
      exercises: draft.activeExercises,
      startedAtMs: draft.startedAtMs,
    });
  };

  const loadFreshWorkout = async (
    targetRoutineId: string | undefined,
    targetLogId: string | undefined,
    rules: RestRules | undefined,
    deload: DeloadWindow | null
  ) => {
    const now = Date.now();
    sessionLogIdRef.current = generateSessionLogId(now);
    setActiveRoutineId(targetRoutineId);
    setActiveWorkoutLogId(targetLogId);
    setStartedAtMs(now);
    setStartTime(new Date(now).toISOString());
    setActiveRest(null);
    setHasSessionEdits(false);
    clearPendingUndo();

    if (targetRoutineId) {
      const routine = await RoutineRepository.getById(targetRoutineId);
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
              id: `temp_${re.exercise!.id}_${idx + 1}_${now}_${idx}`,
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
        draftDirtyRef.current = false;
        draftHydratedRef.current = true;
        pushLiveActivity(null, {
          workoutName: routine.name,
          exercises: loadedItems,
          startedAtMs: now,
        });
        return;
      }
    }

    // Repeating a past freestyle log ("Do this workout today")
    if (targetLogId) {
      const [log, all] = await Promise.all([
        WorkoutLogRepository.getById(targetLogId),
        ExerciseRepository.getAll(),
      ]);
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
              id: `temp_${g.exercise.id}_${idx + 1}_${now}_${idx}`,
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
        draftDirtyRef.current = false;
        draftHydratedRef.current = true;
        pushLiveActivity(null, {
          workoutName: log.name,
          exercises: loadedItems,
          startedAtMs: now,
        });
        return;
      }
    }
    draftDirtyRef.current = false;
    draftHydratedRef.current = true;
    pushLiveActivity(null, {
      workoutName: 'Freestyle Lift',
      exercises: [],
      startedAtMs: now,
    });
  };

  const loadInitialData = async (forceFresh: boolean) => {
    draftHydratedRef.current = false;
    finishedOrDiscardedRef.current = false;

    const [rules, deload, existingDraft] = await Promise.all([
      CycleRepository.getRestRules(),
      CycleRepository.getActiveDeload(),
      forceFresh ? Promise.resolve(null) : loadActiveWorkoutDraft(),
    ]);
    setRestRules(rules);
    setActiveDeload(deload);

    if (!forceFresh && existingDraft) {
      if (routeResumeDraft) {
        hydrateFromDraft(existingDraft);
        return;
      }

      const matchesSameSession =
        (routeRoutineId && existingDraft.routineId === routeRoutineId) ||
        (routeWorkoutLogId && existingDraft.workoutLogId === routeWorkoutLogId) ||
        (!routeRoutineId && !routeWorkoutLogId && !existingDraft.routineId && !existingDraft.workoutLogId);

      if (matchesSameSession) {
        hydrateFromDraft(existingDraft);
        return;
      }

      // A different workout draft is already active — prompt user before overwriting
      setDraftConflict(existingDraft);
      return;
    }

    await loadFreshWorkout(routeRoutineId, routeWorkoutLogId, rules, deload);
  };

  const handleResolveConflictResume = () => {
    if (!draftConflict) return;
    const draft = draftConflict;
    setDraftConflict(null);
    hydrateFromDraft(draft);
  };

  const handleResolveConflictStartNew = async () => {
    setDraftConflict(null);
    await clearActiveWorkoutDraft();
    await cancelRestEndNotification();
    await loadFreshWorkout(routeRoutineId, routeWorkoutLogId, restRules, activeDeload);
  };

  const handleKeepRunningAndExit = async () => {
    setLeaveModalVisible(false);
    if (latestDraftRef.current) {
      draftDirtyRef.current = false;
      await saveActiveWorkoutDraft({
        ...latestDraftRef.current,
        updatedAt: Date.now(),
      });
      const curRest = activeRestRef.current;
      if (curRest && curRest.endsAt > Date.now() + 2000) {
        const exName = latestDraftRef.current.activeExercises[curRest.exIndex]?.exercise.name;
        scheduleRestEndNotification(curRest.endsAt, exName).catch(() => {});
      }
    }
    navigation.goBack();
  };

  const handleDiscardAndExit = async () => {
    finishedOrDiscardedRef.current = true;
    draftDirtyRef.current = false;
    setLeaveModalVisible(false);
    clearPendingUndo();
    await clearActiveWorkoutDraft();
    await cancelRestEndNotification();
    await endRestLiveActivity();
    navigation.goBack();
  };

  // Shared rest timer helpers (OS notifications are scheduled only when app backgrounds)
  const startRest = useCallback((exIndex: number, secondsOverride?: number) => {
    const exList = latestDraftRef.current?.activeExercises ?? [];
    const duration = secondsOverride ?? exList[exIndex]?.restSeconds ?? 90;
    const now = Date.now();
    const endsAt = now + duration * 1000;
    const nextRest: ActiveRestState = {
      exIndex,
      endsAt,
      total: duration,
    };
    vibratedForEndsAtRef.current = null;
    draftDirtyRef.current = true;
    setActiveRest(nextRest);
    if (AppState.currentState !== 'active') {
      scheduleRestEndNotification(endsAt, exList[exIndex]?.exercise.name).catch(() => {});
    } else {
      cancelRestEndNotification().catch(() => {});
      primeRestNotificationPermission().catch(() => {});
    }
    pushLiveActivityRef.current(nextRest);
  }, []);

  const adjustRest = useCallback((deltaSec: number) => {
    const curRest = activeRestRef.current;
    if (!curRest) return;
    const exList = latestDraftRef.current?.activeExercises ?? [];
    const now = Date.now();
    const currentRem = Math.max(0, Math.ceil((curRest.endsAt - now) / 1000));
    const nextRem = Math.max(5, currentRem + deltaSec);
    const nextEndsAt = now + nextRem * 1000;
    const nextRest: ActiveRestState = {
      ...curRest,
      endsAt: nextEndsAt,
      total: Math.max(curRest.total, nextRem),
    };
    vibratedForEndsAtRef.current = null;
    draftDirtyRef.current = true;
    setActiveRest(nextRest);
    if (AppState.currentState !== 'active') {
      scheduleRestEndNotification(
        nextEndsAt,
        exList[curRest.exIndex]?.exercise.name
      ).catch(() => {});
    } else {
      cancelRestEndNotification().catch(() => {});
    }
    pushLiveActivityRef.current(nextRest);
  }, []);

  const stopRest = useCallback(() => {
    vibratedForEndsAtRef.current = null;
    draftDirtyRef.current = true;
    setActiveRest(null);
    cancelRestEndNotification().catch(() => {});
    pushLiveActivityRef.current(null);
  }, []);

  const handleChangeRestDuration = useCallback(async (exIndex: number, newSeconds: number) => {
    const clean = Math.max(15, Math.round(newSeconds));
    let routineExerciseId: string | undefined;
    draftDirtyRef.current = true;
    setActiveExercises((prev) => {
      const item = prev[exIndex];
      if (!item) return prev;
      routineExerciseId = item.routineExerciseId;
      const next = [...prev];
      next[exIndex] = { ...item, restSeconds: clean };
      return next;
    });

    if (routineExerciseId) {
      await RoutineRepository.updateRestSeconds(routineExerciseId, clean);
    }
  }, []);

  const handlePastePrevious = useCallback(
    (exIndex: number) => {
      let anyPasted = false;
      setActiveExercises((prev) => {
        const exItem = prev[exIndex];
        if (!exItem) return prev;
        const nextSets = exItem.sets.map((s) => {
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
        if (!anyPasted) return prev;
        draftDirtyRef.current = true;
        const next = [...prev];
        next[exIndex] = { ...exItem, sets: nextSets };
        return next;
      });

      if (anyPasted) {
        setPastedExerciseIndex(exIndex);
        if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current);
        pasteTimerRef.current = setTimeout(() => {
          pasteTimerRef.current = null;
          setPastedExerciseIndex((prev) => (prev === exIndex ? null : prev));
        }, 1500);
      }
    },
    [activeDeload]
  );

  const handleUpdateSetField = useCallback(
    (exIdx: number, setIdx: number, field: 'reps' | 'weight', val: string) => {
      draftDirtyRef.current = true;
      setActiveExercises((prev) => {
        const ex = prev[exIdx];
        const targetSet = ex?.sets[setIdx];
        if (!ex || !targetSet || targetSet[field] === val) return prev;
        const nextSets = [...ex.sets];
        nextSets[setIdx] = { ...targetSet, [field]: val };
        const next = [...prev];
        next[exIdx] = { ...ex, sets: nextSets };
        return next;
      });
    },
    []
  );

  const handleAddSet = useCallback(
    (exIndex: number) => {
      clearPendingUndo();
      draftDirtyRef.current = true;
      setActiveExercises((prev) => {
        const targetEx = prev[exIndex];
        if (!targetEx) return prev;
        const lastSet = targetEx.sets[targetEx.sets.length - 1];
        const nextSets = [
          ...targetEx.sets,
          {
            id: `temp_${targetEx.exercise.id}_${targetEx.sets.length + 1}_${Date.now()}`,
            setNumber: targetEx.sets.length + 1,
            weight: '',
            reps: '',
            targetRepsMin: lastSet ? lastSet.targetRepsMin : 8,
            targetRepsMax: lastSet ? lastSet.targetRepsMax : 12,
            targetRepsLabel: lastSet ? lastSet.targetRepsLabel : '8-12',
            rpe: '8',
          },
        ];
        const next = [...prev];
        next[exIndex] = { ...targetEx, sets: nextSets };
        return next;
      });
      setHasSessionEdits(true);
    },
    [clearPendingUndo]
  );

  const handleRemoveSet = useCallback((exIndex: number, setIndex: number) => {
    const exList = latestDraftRef.current?.activeExercises ?? [];
    const targetEx = exList[exIndex];
    if (!targetEx || targetEx.sets.length <= 1) return;
    const removedSet = targetEx.sets[setIndex];
    if (!removedSet) return;

    draftDirtyRef.current = true;
    setActiveExercises((prev) => {
      const curEx = prev[exIndex];
      if (!curEx || curEx.sets.length <= 1) return prev;
      const remainingSets = curEx.sets
        .filter((_, i) => i !== setIndex)
        .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
      const next = [...prev];
      next[exIndex] = { ...curEx, sets: remainingSets };
      return next;
    });
    setHasSessionEdits(true);

    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setPendingUndo({
      exIndex,
      setIndex,
      exerciseId: targetEx.exercise.id,
      exerciseName: targetEx.exercise.name,
      removedSet: { ...removedSet },
    });
    undoTimerRef.current = setTimeout(() => {
      setPendingUndo(null);
      undoTimerRef.current = null;
    }, 5000);
  }, []);

  const handleUndoRemoveSet = () => {
    if (!pendingUndo) return;
    const { exIndex, setIndex, exerciseId, removedSet } = pendingUndo;
    clearPendingUndo();
    draftDirtyRef.current = true;

    setActiveExercises((prev) => {
      const targetEx = prev[exIndex];
      if (!targetEx || targetEx.exercise.id !== exerciseId) return prev;
      const nextSets = [...targetEx.sets];
      const clampedIdx = Math.max(0, Math.min(setIndex, nextSets.length));
      nextSets.splice(clampedIdx, 0, removedSet);
      const renumbered = nextSets.map((s, idx) => ({ ...s, setNumber: idx + 1 }));
      const next = [...prev];
      next[exIndex] = { ...targetEx, sets: renumbered };
      return next;
    });
  };

  const handleSwapExercise = async (newExercise: Exercise, updatePlanPermanently = false) => {
    if (swapTargetIndex === null) return;
    clearPendingUndo();
    const prevSets = await WorkoutLogRepository.getPreviousSetsForExercise(newExercise.id);
    const updated = [...activeExercises];
    const target = updated[swapTargetIndex];
    if (!target) return;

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

    draftDirtyRef.current = true;
    setActiveExercises(updated);
    setSwapTargetIndex(null);

    if (updatePlanPermanently && target.routineExerciseId) {
      await RoutineRepository.swapRoutineExercise(target.routineExerciseId, newExercise.id, newRest);
      syncBerzerkWidgets().catch(() => {});
      setStatusToast(`Plan updated → ${newExercise.name}`);
      if (statusToastTimerRef.current) clearTimeout(statusToastTimerRef.current);
      statusToastTimerRef.current = setTimeout(() => {
        statusToastTimerRef.current = null;
        setStatusToast(null);
      }, 2500);
    } else {
      setHasSessionEdits(true);
    }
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

    draftDirtyRef.current = true;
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

  const handleOpenRestModal = useCallback(() => setRestModalVisible(true), []);
  const handleOpenNotesModal = useCallback((exIdx: number) => {
    const exItem = latestDraftRef.current?.activeExercises[exIdx];
    if (!exItem) return;
    const coachingNotes = [exItem.notes, exItem.exercise.instructions].filter(Boolean).join('\n\n');
    setPersonalNoteDraft(exItem.exercise.personalNote || '');
    setNotesModalData({
      exIdx,
      exerciseId: exItem.exercise.id,
      title: exItem.exercise.name,
      coachingNotes,
    });
  }, []);

  const handleSaveSetupNote = async (overrideText?: string) => {
    if (!notesModalData || savingSetupNote) return;
    setSavingSetupNote(true);
    try {
      const targetText = overrideText !== undefined ? overrideText : personalNoteDraft;
      const cleaned = await ExerciseRepository.updatePersonalNote(
        notesModalData.exerciseId,
        targetText
      );
      draftDirtyRef.current = true;
      setActiveExercises((prev) =>
        prev.map((item) =>
          item.exercise.id === notesModalData.exerciseId
            ? { ...item, exercise: { ...item.exercise, personalNote: cleaned } }
            : item
        )
      );
      setPersonalNoteDraft(cleaned || '');
      setNotesModalData(null);
    } finally {
      setSavingSetupNote(false);
    }
  };
  const handleOpenSwapModal = useCallback((exIdx: number) => {
    setSwapTargetIndex(exIdx);
    setSwapModalVisible(true);
  }, []);

  const handlePeekExercise = useCallback((exIdx: number) => {
    const exItem = latestDraftRef.current?.activeExercises[exIdx];
    if (!exItem) return;
    Keyboard.dismiss();
    setPeekExercise(exItem.exercise);
  }, []);

  const handleFinishWorkout = async () => {
    // Synchronous re-entrancy lock prevents double-taps from logging duplicate workouts
    if (finishingRef.current || finishedOrDiscardedRef.current) return;
    finishingRef.current = true;
    setIsFinishing(true);
    setErrorBanner(null);
    clearPendingUndo();
    Keyboard.dismiss();

    try {
      const prevRoutineLog = activeRoutineId
        ? await WorkoutLogRepository.getLastLogForRoutine(activeRoutineId)
        : null;

    const prevExStats = new Map<
      string,
      { volume: number; best1RM: number; topWeight: number; topReps: number }
    >();
    if (prevRoutineLog?.sets) {
      for (const ps of prevRoutineLog.sets) {
        if (!ps.isCompleted) continue;
        const curr = prevExStats.get(ps.exerciseId) || {
          volume: 0,
          best1RM: 0,
          topWeight: 0,
          topReps: 0,
        };
        curr.volume += calculateSetVolume(ps.weight, ps.reps);
        if (ps.estimatedOneRepMax > curr.best1RM) {
          curr.best1RM = ps.estimatedOneRepMax;
        }
        if (
          ps.weight > curr.topWeight ||
          (ps.weight === curr.topWeight && ps.reps > curr.topReps)
        ) {
          curr.topWeight = ps.weight;
          curr.topReps = ps.reps;
        }
        prevExStats.set(ps.exerciseId, curr);
      }
    }

    const loggedSets: Omit<SetLog, 'id' | 'workoutLogId'>[] = [];
    const prsHit: ExercisePRHit[] = [];
    const exerciseSummaries: WorkoutSummaryExercise[] = [];
    let totalVolume = 0;
    let baselineCount = 0;

    for (const ex of activeExercises) {
      let loggedSetNum = 0;
      let exVolume = 0;
      let bestWeight = 0;
      let bestReps = 0;
      let best1RM = 0;
      let best1RMWeight = 0;
      let best1RMReps = 0;
      let topRepsAny = 0;
      const startSetIdx = loggedSets.length;

      for (const s of ex.sets) {
        const reps = parseInt(s.reps, 10) || 0;
        if (reps <= 0) continue;

        loggedSetNum++;
        const weight = parseFloat(s.weight) || 0;
        const e1rm = calculate1RM(weight, reps);
        exVolume += calculateSetVolume(weight, reps);

        if (reps > topRepsAny) topRepsAny = reps;
        if (weight > bestWeight || (weight === bestWeight && reps > bestReps)) {
          bestWeight = weight;
          bestReps = reps;
        }
        if (e1rm > best1RM) {
          best1RM = e1rm;
          best1RMWeight = weight;
          best1RMReps = reps;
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
          isPr: false,
        });
      }

      if (loggedSetNum === 0) continue;
      totalVolume += exVolume;

      let exHasPR = false;
      let isBaseline = false;

      if (bestWeight > 0) {
        const evalRes = await PRRepository.evaluateExerciseSessionPRs({
          exerciseId: ex.exercise.id,
          exerciseName: ex.exercise.name,
          bestWeight,
          bestReps,
          best1RM,
          best1RMWeight,
          best1RMReps,
        });
        isBaseline = evalRes.isBaseline;
        if (isBaseline) baselineCount += 1;

        if (evalRes.prHits.length > 0) {
          exHasPR = true;
          prsHit.push(...evalRes.prHits);
          const primaryPr = evalRes.prHits[0];
          for (let i = startSetIdx; i < loggedSets.length; i++) {
            const ls = loggedSets[i];
            if (
              (primaryPr.prType === '1RM' && ls.estimatedOneRepMax === best1RM) ||
              (primaryPr.prType === 'Weight' && ls.weight === bestWeight)
            ) {
              ls.isPr = true;
              ls.prType = primaryPr.prType;
            }
          }
        }
      }

      const prevStats = prevExStats.get(ex.exercise.id);
      const prevVolume = prevStats && prevStats.volume > 0 ? Math.round(prevStats.volume) : null;
      const volumeDeltaPct =
        prevVolume !== null
          ? Math.round(((exVolume - prevVolume) / prevVolume) * 1000) / 10
          : null;
      const prevBest1RM =
        prevStats && prevStats.best1RM > 0 ? Math.round(prevStats.best1RM * 10) / 10 : null;
      const e1rmDeltaPct =
        prevBest1RM !== null && best1RM > 0
          ? Math.round(((best1RM - prevBest1RM) / prevBest1RM) * 1000) / 10
          : null;

      exerciseSummaries.push({
        exerciseId: ex.exercise.id,
        exerciseName: ex.exercise.name,
        setsCount: loggedSetNum,
        topWeight: bestWeight,
        topReps: bestWeight > 0 ? bestReps : topRepsAny,
        best1RM,
        volume: Math.round(exVolume),
        prevVolume,
        volumeDeltaPct,
        prevBest1RM,
        e1rmDeltaPct,
        prevTopWeight: prevStats ? prevStats.topWeight : null,
        prevTopReps: prevStats ? prevStats.topReps : null,
        isBaseline,
        hasPR: exHasPR,
      });
    }

    if (loggedSets.length === 0) {
      finishingRef.current = false;
      setIsFinishing(false);
      setErrorBanner('Enter reps above 0 on at least one working set (e.g. 6 reps) before finishing.');
      return;
    }

    const durationMinutes = Math.max(1, Math.round((Date.now() - startedAtMs) / 60000));
    const now = new Date().toISOString();

    finishedOrDiscardedRef.current = true;

    await WorkoutLogRepository.save({
      id: sessionLogIdRef.current,
      routineId: activeRoutineId,
      name: workoutName,
      startTime,
      endTime: now,
      durationMinutes,
      totalVolume,
      totalSets: loggedSets.length,
      prCount: prsHit.length,
      notes: '',
      rating: 5,
      sets: loggedSets,
    });

    const advanced = activeRoutineId
      ? await CycleRepository.advanceIfNextUp(activeRoutineId)
      : false;
    await clearActiveWorkoutDraft();
    setActiveRest(null);
    await cancelRestEndNotification();
    await endRestLiveActivity();
    if (!advanced) {
      syncBerzerkWidgets().catch(() => {});
    }

    // Silent rolling local auto-snapshot (last 7 workouts) — non-blocking
    try {
      const backupMod = require('../backup/backupService') as typeof import('../backup/backupService');
      backupMod.saveLocalAutoSnapshot('auto').catch(() => {});
    } catch {
      // non-fatal
    }

    const prevSessionVolume =
      prevRoutineLog && prevRoutineLog.totalVolume > 0
        ? Math.round(prevRoutineLog.totalVolume)
        : null;
    const sessionVolumeDeltaKg =
      prevSessionVolume !== null ? Math.round(totalVolume - prevSessionVolume) : null;
    const sessionVolumeDeltaPct =
      prevSessionVolume !== null && sessionVolumeDeltaKg !== null
        ? Math.round((sessionVolumeDeltaKg / prevSessionVolume) * 1000) / 10
        : null;

    const summary: WorkoutSummaryData = {
      workoutName,
      durationMinutes,
      totalVolume: Math.round(totalVolume),
      totalSets: loggedSets.length,
      prevSessionSets: prevRoutineLog
        ? prevRoutineLog.totalSets || (prevRoutineLog.sets || []).filter((s) => s.isCompleted).length
        : null,
      prevSessionVolume,
      sessionVolumeDeltaKg,
      sessionVolumeDeltaPct,
      baselineCount,
      prsHit,
      exercises: exerciseSummaries,
    };

    const editedExercises = activeExercises.map((ex) => ({
      exerciseId: ex.exercise.id,
      restSeconds: ex.restSeconds,
      model: ex.model,
      notes: ex.notes,
      sets: ex.sets.map((s) => ({
        setType: 'N' as const,
        repsMin: s.targetRepsMin,
        repsMax: s.targetRepsMax,
      })),
    }));

    navigation.replace('WorkoutSummary', {
      summary,
      routineId: activeRoutineId,
      hasSessionEdits,
      editedExercises,
    });
    } catch (err: any) {
      finishingRef.current = false;
      finishedOrDiscardedRef.current = false;
      setIsFinishing(false);
      setErrorBanner(err?.message || 'Could not save workout. Please try again.');
    }
  };

  const buildExerciseSubtitle = (exItem: ActiveExerciseItem) => {
    const repParts = exItem.sets.slice(0, 4).map((s) => s.targetRepsLabel);
    const repsStr = `${exItem.sets.length} set${exItem.sets.length === 1 ? '' : 's'} × (${repParts.join(', ')}${
      exItem.sets.length > 4 ? ', …' : ''
    })`;
    return exItem.model ? `${repsStr} · ${exItem.model}` : repsStr;
  };

  const allFilteredAddExercises = useMemo(() => {
    if (!addExModalVisible) return [];
    return filterAndRankExercises(allExercises, debouncedExSearch, {
      frequentIds: frequentExIds,
      limit: debouncedExSearch.trim() ? PICKER_PAGE_SIZE : undefined,
    });
  }, [addExModalVisible, allExercises, debouncedExSearch, frequentExIds]);

  const filteredAddExercises = useMemo(
    () => allFilteredAddExercises.slice(0, pickerLimit),
    [allFilteredAddExercises, pickerLimit]
  );

  const liveSetProgress = useMemo(() => {
    let completedSets = 0;
    let totalSets = 0;
    for (const ex of activeExercises) {
      totalSets += ex.sets.length;
      for (const s of ex.sets) {
        if ((parseInt(s.reps, 10) || 0) > 0) {
          completedSets += 1;
        }
      }
    }
    return { completedSets, totalSets };
  }, [activeExercises]);

  const modalExerciseIndex = activeRest ? activeRest.exIndex : 0;
  const modalExercise = activeExercises[modalExerciseIndex];
  const innerCardRadius = getNestedRadius(22, 1, 18, 11);
  const keyboardHeight = useKeyboardHeight();

  return (
    <View style={styles.container}>
      <AmbientBackdrop />
      {/* Solid Cockpit Top Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(14, insets.top + 8) }]}>
        <View style={styles.topBarLeft}>
          <TouchableOpacity
            onPress={() => setLeaveModalVisible(true)}
            activeOpacity={0.8}
            style={styles.backIconBtn}
          >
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
              <ElapsedClockText startedAtMs={startedAtMs} style={styles.elapsedTimerText} />
              <View
                style={[
                  styles.liveVolPill,
                  liveSetProgress.totalSets > 0 &&
                    liveSetProgress.completedSets >= liveSetProgress.totalSets &&
                    styles.liveSetsPillComplete,
                ]}
              >
                <Text
                  style={[
                    styles.liveVolText,
                    liveSetProgress.totalSets > 0 &&
                      liveSetProgress.completedSets >= liveSetProgress.totalSets && {
                        color: Colors.success,
                      },
                  ]}
                >
                  {liveSetProgress.completedSets}/{liveSetProgress.totalSets} SETS
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.topBarActions}>
          <TouchableOpacity
            onPress={() => setPlateCalcVisible(true)}
            activeOpacity={0.8}
            style={styles.quickToolBtn}
          >
            <Disc size={17} color={Colors.text} />
          </TouchableOpacity>
          <TopRestButton
            restEndsAt={activeRest ? activeRest.endsAt : null}
            iconColor={Colors.primary}
            onPress={handleOpenRestModal}
            btnStyle={styles.quickToolBtn}
            liveStyle={styles.timerBtnLive}
            textStyle={styles.topRestCountdown}
          />
          <Button
            title="FINISH"
            size="sm"
            variant="primary"
            loading={isFinishing}
            disabled={isFinishing}
            onPress={handleFinishWorkout}
          />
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

      {statusToast ? (
        <View style={styles.statusToastBanner}>
          <Check size={14} color={Colors.success} />
          <Text style={styles.statusToastText} numberOfLines={1}>
            {statusToast}
          </Text>
        </View>
      ) : null}

      <ScrollView
        style={styles.scrollList}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(40, insets.bottom + 24) + (keyboardHeight > 0 ? keyboardHeight + 76 : 0) },
        ]}
      >
        {activeExercises.map((exItem, exIdx) => (
          <ExerciseCard
            key={exItem.routineExerciseId || `${exItem.exercise.id}_${exIdx}`}
            exItem={exItem}
            exIdx={exIdx}
            restEndsAt={activeRest?.exIndex === exIdx ? activeRest.endsAt : null}
            restTotal={activeRest?.exIndex === exIdx ? activeRest.total : exItem.restSeconds}
            justPasted={pastedExerciseIndex === exIdx}
            colors={Colors}
            styles={styles}
            onStartRest={startRest}
            onAdjustRest={adjustRest}
            onStopRest={stopRest}
            onChangeRestDuration={handleChangeRestDuration}
            onPastePrevious={handlePastePrevious}
            onOpenNotes={handleOpenNotesModal}
            onOpenSwap={handleOpenSwapModal}
            onPeekExercise={handlePeekExercise}
            onUpdateSetField={handleUpdateSetField}
            onAddSet={handleAddSet}
            onRemoveSet={handleRemoveSet}
          />
        ))}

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
      {restModalVisible ? (
        <RestTimerModal
          visible
          onClose={() => setRestModalVisible(false)}
          restEndsAt={activeRest ? activeRest.endsAt : null}
          total={activeRest?.total || modalExercise?.restSeconds || 90}
          exerciseName={modalExercise?.exercise.name}
          defaultSeconds={modalExercise?.restSeconds || 90}
          onStart={(sec) => startRest(modalExerciseIndex, sec)}
          onAdjust={adjustRest}
          onStop={stopRest}
        />
      ) : null}

      {/* Plate Calculator Modal */}
      {plateCalcVisible ? (
        <PlateCalculatorModal
          visible
          onClose={() => setPlateCalcVisible(false)}
          targetWeight={targetPlateWeight}
        />
      ) : null}

      {/* Swap Exercise Modal */}
      {swapModalVisible ? (
        <SwapExerciseModal
          visible
          onClose={() => setSwapModalVisible(false)}
          currentExercise={swapTargetIndex !== null ? activeExercises[swapTargetIndex]?.exercise : undefined}
          allowPermanentUpdate={Boolean(
            activeRoutineId &&
              swapTargetIndex !== null &&
              activeExercises[swapTargetIndex]?.routineExerciseId
          )}
          onSelectSwap={handleSwapExercise}
        />
      ) : null}

      {/* Exercise Notes & Sticky Setup Note Modal */}
      <Modal
        visible={notesModalData !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setNotesModalData(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.centerOverlay}
        >
          <View style={styles.notesCard}>
            <View style={styles.modalHeader}>
              <View style={styles.titleRow}>
                <FileText size={18} color={Colors.primary} />
                <Text style={styles.modalTitle} numberOfLines={1}>
                  {notesModalData?.title}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setNotesModalData(null)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.notesSectionLabel}>MY MACHINE / SETUP NOTE</Text>
            <TextInput
              style={styles.setupNoteInput}
              placeholder="e.g. Seat notch 3 · Pin 4 · Narrow grip"
              placeholderTextColor={Colors.textMuted}
              multiline
              value={personalNoteDraft}
              onChangeText={setPersonalNoteDraft}
            />
            <View style={styles.setupNoteActions}>
              {personalNoteDraft.trim().length > 0 ? (
                <TouchableOpacity
                  style={styles.clearSetupBtn}
                  onPress={() => handleSaveSetupNote('')}
                  disabled={savingSetupNote}
                >
                  <Text style={styles.clearSetupBtnText}>Clear</Text>
                </TouchableOpacity>
              ) : null}
              <Button
                title={savingSetupNote ? 'Saving...' : 'Save Setup Note'}
                variant="primary"
                size="sm"
                loading={savingSetupNote}
                onPress={() => handleSaveSetupNote()}
                style={{ flex: 1 }}
              />
            </View>

            {notesModalData?.coachingNotes ? (
              <>
                <Text style={styles.notesSectionLabel}>PROGRAM &amp; FORM CUES</Text>
                <ScrollView style={{ maxHeight: 200 }}>
                  <Text style={styles.notesBody}>{notesModalData.coachingNotes}</Text>
                </ScrollView>
              </>
            ) : null}

            <Button title="Close" variant="secondary" size="sm" onPress={() => setNotesModalData(null)} />
          </View>
        </KeyboardAvoidingView>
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
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              maxToRenderPerBatch={20}
              windowSize={7}
              onEndReachedThreshold={0.4}
              onEndReached={() => {
                if (pickerLimit < allFilteredAddExercises.length) {
                  setPickerLimit((n) => n + PICKER_PAGE_SIZE);
                }
              }}
              contentContainerStyle={{ gap: 8, paddingBottom: 30 }}
              ListEmptyComponent={
                <View style={styles.emptySearchBox}>
                  <Text style={styles.emptySearchText}>
                    No local exercises found{exSearch ? ` for "${exSearch}"` : ''}.
                  </Text>
                  {exSearch ? (
                    <TouchableOpacity
                      style={styles.clearSearchBtn}
                      onPress={() => setExSearch('')}
                    >
                      <Text style={styles.clearSearchBtnText}>Clear search</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              }
              ListFooterComponent={
                <OnlineSearchFooter
                  query={debouncedExSearch}
                  existingExercises={allExercises}
                  actionLabel="Add"
                  onExerciseReady={(ex) => {
                    setAllExercises((prev) => [...prev, ex]);
                    handleAddExerciseToWorkout(ex);
                  }}
                />
              }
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

      {/* Leave Workout Confirmation Modal */}
      <Modal
        visible={leaveModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setLeaveModalVisible(false)}
      >
        <View style={styles.centerOverlay}>
          <View style={styles.leaveCard}>
            <Text style={styles.modalTitle}>Leave Workout?</Text>
            <Text style={styles.leaveBody}>
              Keep your workout running in the background (sets &amp; timer stay saved on Home) or
              discard this session.
            </Text>
            <View style={{ gap: 8 }}>
              <Button
                title="Keep Running (Go Home)"
                variant="primary"
                size="md"
                onPress={handleKeepRunningAndExit}
              />
              <Button
                title="Discard Workout"
                variant="danger"
                size="md"
                onPress={handleDiscardAndExit}
              />
              <Button
                title="Cancel"
                variant="secondary"
                size="sm"
                onPress={() => setLeaveModalVisible(false)}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Active Draft Conflict Modal */}
      <Modal
        visible={draftConflict !== null}
        transparent
        animationType="fade"
        onRequestClose={() => navigation.goBack()}
      >
        <View style={styles.centerOverlay}>
          <View style={styles.leaveCard}>
            <Text style={styles.modalTitle}>Workout Already Running</Text>
            <Text style={styles.leaveBody}>
              You have an unfinished session for{' '}
              <Text style={{ color: Colors.text, fontWeight: '800' }}>
                {draftConflict?.workoutName}
              </Text>{' '}
              (⏱{' '}
              {draftConflict
                ? formatElapsedTime(
                    Math.max(0, Math.floor((Date.now() - draftConflict.startedAtMs) / 1000))
                  )
                : '0:00'}
              ). Resume it or replace it with this workout?
            </Text>
            <View style={{ gap: 8 }}>
              <Button
                title={`Resume ${draftConflict?.workoutName || 'Current'}`}
                variant="primary"
                size="md"
                onPress={handleResolveConflictResume}
              />
              <Button
                title="Start New & Discard Old"
                variant="danger"
                size="md"
                onPress={handleResolveConflictStartNew}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Exercise History Mid-Workout Peek Modal */}
      {peekExercise ? (
        <ExerciseHistoryPeekModal
          visible
          exercise={peekExercise}
          onClose={() => setPeekExercise(null)}
        />
      ) : null}

      {/* Floating 5-Second Undo Toast */}
      {pendingUndo ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.undoToastAnchor,
            {
              bottom:
                keyboardHeight > 0
                  ? keyboardHeight + 58
                  : Math.max(24, insets.bottom + 16),
            },
          ]}
        >
          <View style={styles.undoToastCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.undoToastTitle} numberOfLines={1}>
                Removed Set {pendingUndo.removedSet.setNumber}
              </Text>
              <Text style={styles.undoToastSub} numberOfLines={1}>
                {pendingUndo.exerciseName}
                {pendingUndo.removedSet.reps
                  ? ` · ${pendingUndo.removedSet.reps} × ${pendingUndo.removedSet.weight || 0} kg`
                  : ''}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.undoToastBtn}
              onPress={handleUndoRemoveSet}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Undo remove set"
            >
              <Undo2 size={14} color={Colors.buttonText} />
              <Text style={styles.undoToastBtnText}>UNDO</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      <KeyboardDoneBar label="Set weight / reps" />
    </View>
  );
};

const createStyles = (Colors: ThemeColors, isLight: boolean) =>
  StyleSheet.create({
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
      backgroundColor: Colors.backgroundSecondary,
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
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: Colors.card,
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
    fontFamily: FontFamily.displayExtraBold,
    fontSize: 17,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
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
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },
  liveVolPill: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 3,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  liveSetsPillComplete: {
    backgroundColor: Colors.successGlow,
    borderColor: Colors.success,
  },
  liveVolText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickToolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minWidth: 36,
    height: 36,
    paddingHorizontal: 8,
    borderRadius: 4,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  timerBtnLive: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primaryBorder,
    paddingHorizontal: 9,
  },
  topRestCountdown: {
    fontFamily: FontFamily.monoBold,
    fontSize: 12,
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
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
    padding: 15,
    borderRadius: 6,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 8,
  },
  exTitleContainer: {
    flex: 1,
  },
  exNameText: {
    fontFamily: FontFamily.displayBold,
    fontSize: 18,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: Colors.text,
  },
  exMetaLine: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    color: Colors.primary,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  exCategoryText: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
    marginTop: 3,
  },
  exHeaderRightCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  exHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  disabledActionHint: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 4,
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
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
    marginBottom: 8,
    gap: 10,
  },
  colHeader: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    letterSpacing: 0.9,
    color: Colors.textMuted,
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
    gap: 10,
    paddingTop: 8,
    paddingBottom: 12,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  setNumText: {
    width: 34,
    fontFamily: FontFamily.monoBold,
    fontSize: 15,
    color: Colors.text,
    fontVariant: ['tabular-nums'],
  },
  prevText: {
    flex: 1.35,
    fontFamily: FontFamily.monoMedium,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  numericInput: {
    flex: 1,
    height: 44,
    backgroundColor: Colors.inputBg,
    borderRadius: 4,
    paddingHorizontal: 10,
    color: Colors.text,
    fontFamily: FontFamily.monoBold,
    fontSize: 16,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    fontVariant: ['tabular-nums'],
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
  swipeDeleteHint: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  leaveCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: 6,
    padding: 20,
    gap: 14,
  },
  leaveBody: {
    fontSize: 13,
    lineHeight: 20,
    color: Colors.textSecondary,
  },
  undoToastAnchor: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 40,
  },
  undoToastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    backgroundColor: Colors.card,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
  },
  undoToastTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
  },
  undoToastSub: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 1,
  },
  undoToastBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primary,
    borderRadius: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  undoToastBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: Colors.buttonText,
    letterSpacing: 0.4,
  },
  centerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.80)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  notesCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: 6,
    padding: 20,
    gap: 14,
  },
  notesBody: {
    fontSize: 14,
    lineHeight: 22,
    maxWidth: 520,
    color: Colors.textSecondary,
  },
  statusToastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: Colors.successGlow,
    borderBottomWidth: 1,
    borderBottomColor: Colors.success,
  },
  statusToastText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    color: Colors.success,
  },
  notesSectionLabel: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    color: Colors.textSecondary,
    letterSpacing: 0.9,
    marginTop: 2,
  },
  setupNoteInput: {
    minHeight: 72,
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: Colors.text,
    fontSize: 13,
    lineHeight: 19,
    textAlignVertical: 'top',
  },
  setupNoteActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearSetupBtn: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 4,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  clearSetupBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.danger,
  },
  setupNoteChip: {
    marginTop: 5,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 4,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
  },
  setupNoteChipText: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    color: Colors.primary,
  },
  iconActionBtnSetup: {
    borderColor: Colors.primaryBorder,
    backgroundColor: Colors.primarySoft,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.80)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    height: '78%',
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    padding: 20,
    gap: 12,
  },
  emptySearchBox: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 10,
  },
  emptySearchText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  clearSearchBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
  },
  clearSearchBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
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
    borderRadius: 4,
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
    borderRadius: 4,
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
