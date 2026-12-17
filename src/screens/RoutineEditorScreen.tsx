import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Modal,
  FlatList,
  Platform,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Save,
  Plus,
  Trash2,
  ArrowLeft,
  Check,
  Search,
  X,
  ChevronUp,
  ChevronDown,
  RefreshCw,
} from 'lucide-react-native';
import { getContrastTextColor } from '../theme/palettes';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { KeyboardDoneBar, useKeyboardHeight } from '../components/KeyboardDoneBar';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { OnlineSearchFooter } from '../components/OnlineSearchFooter';
import { SwapExerciseModal } from '../components/SwapExerciseModal';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { CycleRepository } from '../database/repositories/cycleRepository';
import { PlanRepository } from '../database/repositories/planRepository';
import { syncBerzerkWidgets } from '../widgets/syncWidgets';
import { formatRestShort, resolveRestSeconds } from '../utils/restRules';
import { filterAndRankExercises } from '../utils/exerciseSearch';
import {
  getGroupName,
  getGroupStyle,
  resolveSplitIcon,
  SPLIT_ICON_OPTIONS,
} from '../utils/workoutGroups';
import { Exercise, RestRules, RoutineExercise, RoutineSet, SplitIconKey } from '../types';

const ROUTINE_PICKER_PAGE_SIZE = 40;

interface EditableRoutineExercise extends Omit<RoutineExercise, 'id' | 'routineId'> {
  exercise?: Exercise;
  sets?: RoutineSet[];
}

export const RoutineEditorScreen: React.FC = () => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const routineId: string | undefined = route.params?.routineId;
  const routePlanId: string | undefined = route.params?.planId;

  const [targetPlanId, setTargetPlanId] = useState<string | undefined>(routePlanId);
  const [targetPlanName, setTargetPlanName] = useState<string | undefined>(undefined);
  const [addToActiveCycle, setAddToActiveCycle] = useState(true);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [colorHex, setColorHex] = useState(Colors.primary);
  const [iconKey, setIconKey] = useState<SplitIconKey | undefined>(undefined);
  const [routineExercises, setRoutineExercises] = useState<EditableRoutineExercise[]>([]);
  const [restRules, setRestRules] = useState<RestRules | undefined>(undefined);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [swapIndex, setSwapIndex] = useState<number | null>(null);

  const [pickerVisible, setPickerVisible] = useState(false);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [frequentIds, setFrequentIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [pickerLimit, setPickerLimit] = useState(ROUTINE_PICKER_PAGE_SIZE);

  useEffect(() => {
    loadData();
  }, [routineId]);

  useEffect(() => {
    if (!pickerVisible) return;
    setPickerLimit(ROUTINE_PICKER_PAGE_SIZE);
    let cancelled = false;
    Promise.all([ExerciseRepository.getAll(), ExerciseRepository.getFrequentIds()]).then(
      ([exercises, freq]) => {
        if (!cancelled) {
          setAllExercises(exercises);
          setFrequentIds(freq);
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [pickerVisible]);

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setPickerLimit(ROUTINE_PICKER_PAGE_SIZE);
    }, 80);
    return () => clearTimeout(id);
  }, [searchQuery]);

  const loadData = async () => {
    const [rules, activePlan] = await Promise.all([
      CycleRepository.getRestRules(),
      PlanRepository.getActivePlan(),
    ]);
    setRestRules(rules);

    if (!routineId) {
      const resolvedId = routePlanId || activePlan?.id;
      setTargetPlanId(resolvedId);
      setTargetPlanName(activePlan?.id === resolvedId ? activePlan?.name : undefined);
    }

    if (routineId) {
      const routine = await RoutineRepository.getById(routineId);
      if (routine) {
        setTargetPlanId(routine.planId);
        setName(routine.name);
        setDescription(routine.description || '');
        setColorHex(routine.colorHex || Colors.primary);
        setIconKey(routine.iconKey || undefined);
        setRoutineExercises(
          (routine.exercises || []).map((re) => ({
            exerciseId: re.exerciseId,
            orderIndex: re.orderIndex,
            targetSets: re.targetSets,
            targetRepsMin: re.targetRepsMin,
            targetRepsMax: re.targetRepsMax,
            targetRpe: re.targetRpe,
            restSeconds: re.restSeconds,
            model: re.model || '',
            notes: re.notes || '',
            exercise: re.exercise,
            sets: re.sets,
          }))
        );
      }
    }
  };

  const handleAddExercise = (exercise: Exercise) => {
    const defaultRest = resolveRestSeconds({ workingSetsMinReps: 8, restRules });
    setRoutineExercises((prev) => [
      ...prev,
      {
        exerciseId: exercise.id,
        orderIndex: prev.length,
        targetSets: 3,
        targetRepsMin: 8,
        targetRepsMax: 12,
        targetRpe: 8,
        restSeconds: defaultRest,
        model: '',
        notes: '',
        exercise,
      },
    ]);
    setPickerVisible(false);
    setSearchQuery('');
  };

  const handleRemoveExercise = (index: number) => {
    setRoutineExercises((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMoveExercise = (index: number, delta: -1 | 1) => {
    setRoutineExercises((prev) => {
      const targetIdx = index + delta;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIdx, 0, moved);
      return next.map((item, idx) => ({ ...item, orderIndex: idx }));
    });
  };

  const handleSwapRoutineExercise = (newExercise: Exercise) => {
    if (swapIndex === null) return;
    setRoutineExercises((prev) => {
      const next = [...prev];
      const current = next[swapIndex];
      if (!current) return prev;
      next[swapIndex] = {
        ...current,
        exerciseId: newExercise.id,
        exercise: newExercise,
      };
      return next;
    });
    setSwapIndex(null);
  };

  const updateExerciseParam = (index: number, field: keyof EditableRoutineExercise, value: any) => {
    setRoutineExercises((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleSave = async () => {
    setErrorMsg(null);
    if (!name.trim()) {
      setErrorMsg('Enter a routine name (e.g. "Push B" or "Upper A") before saving.');
      return;
    }
    if (routineExercises.length === 0) {
      setErrorMsg('Please add at least one exercise to this routine.');
      return;
    }

    const group = getGroupName(name);
    const grpColor = getGroupStyle(group).color;

    const saved = await RoutineRepository.save({
      id: routineId,
      planId: routineId ? undefined : targetPlanId,
      name: name.trim(),
      description: description.trim(),
      targetSplit: group,
      colorHex: colorHex || grpColor,
      iconKey,
      exercises: routineExercises.map((re, idx) => {
        const targetSets = Math.max(1, Number(re.targetSets) || 3);
        const minR = Math.max(1, Number(re.targetRepsMin) || 8);
        const maxR = Math.max(minR, Number(re.targetRepsMax) || minR);
        const rest = Math.max(10, Number(re.restSeconds) || 90);

        // Preserve existing explicit warm-up/working set structure when count matches
        const existingWorking = (re.sets || []).filter((s) => s.setType !== 'W');
        const keepExistingSets =
          re.sets && re.sets.length > 0 && existingWorking.length === targetSets;

        return {
          exerciseId: re.exerciseId,
          orderIndex: idx,
          targetSets,
          targetRepsMin: minR,
          targetRepsMax: maxR,
          targetRpe: Number(re.targetRpe) || 8,
          restSeconds: rest,
          model: re.model?.trim() || undefined,
          notes: re.notes?.trim() || '',
          sets: keepExistingSets
            ? re.sets!.map((s, sIdx) => ({
                setNumber: sIdx + 1,
                setType: s.setType,
                repsMin: s.setType === 'W' ? s.repsMin : minR,
                repsMax: s.setType === 'W' ? s.repsMax : maxR,
                weightKg: s.weightKg,
              }))
            : undefined,
        };
      }),
    });

    if (!routineId && addToActiveCycle) {
      await CycleRepository.appendRoutineToCycle(saved.id);
    }
    syncBerzerkWidgets().catch(() => {});

    navigation.goBack();
  };

  const colorOptions = Array.from(new Set(Colors.splitColors));
  const groupPreview = name.trim() ? getGroupName(name) : 'Workout';
  const activeAccent = colorHex || Colors.primary;
  const AutoLogoIcon = resolveSplitIcon(undefined, name || 'Workout');
  const activeLogoLabel = iconKey
    ? SPLIT_ICON_OPTIONS.find((opt) => opt.key === iconKey)?.label || 'Custom'
    : 'Auto';

  const allFilteredPicker = useMemo(() => {
    if (!pickerVisible) return [];
    return filterAndRankExercises(allExercises, debouncedQuery, {
      frequentIds,
      limit: debouncedQuery.trim() ? ROUTINE_PICKER_PAGE_SIZE : undefined,
    });
  }, [pickerVisible, allExercises, debouncedQuery, frequentIds]);

  const filteredPickerExercises = useMemo(
    () => allFilteredPicker.slice(0, pickerLimit),
    [allFilteredPicker, pickerLimit]
  );

  return (
    <View style={styles.container}>
      <AmbientBackdrop />
      <View style={[styles.topBar, { paddingTop: Math.max(14, insets.top + 8) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <ArrowLeft size={20} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>{routineId ? 'EDIT ROUTINE' : 'NEW ROUTINE'}</Text>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Save size={16} color={Colors.buttonText} />
          <Text style={styles.saveBtnText}>SAVE</Text>
        </TouchableOpacity>
      </View>

      {errorMsg ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <TouchableOpacity onPress={() => setErrorMsg(null)}>
            <X size={16} color={Colors.danger} />
          </TouchableOpacity>
        </View>
      ) : null}

      <ScrollView
        style={styles.formScroll}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.formContent,
          keyboardHeight > 0 ? { paddingBottom: keyboardHeight + 76 } : null,
        ]}
      >
        <Card style={styles.sectionCard}>
          <View style={styles.labelRow}>
            <Text style={styles.fieldLabel}>ROUTINE NAME</Text>
            <Text style={styles.groupPreview}>Home chip: {groupPreview}</Text>
          </View>
          <TextInput
            style={styles.textInput}
            placeholder="e.g. Push B or Upper A"
            placeholderTextColor={Colors.textMuted}
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.fieldLabel}>DESCRIPTION (OPTIONAL)</Text>
          <TextInput
            style={[styles.textInput, styles.textArea]}
            placeholder="Focus or notes for this workout day..."
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={2}
            value={description}
            onChangeText={setDescription}
          />

          <Text style={styles.fieldLabel}>CARD COLOR</Text>
          <View style={styles.colorRow}>
            {colorOptions.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.colorCircle, { backgroundColor: c }, colorHex === c && styles.colorCircleSelected]}
                onPress={() => setColorHex(c)}
              >
                {colorHex === c ? <Check size={14} color={getContrastTextColor(c)} /> : null}
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.labelRow}>
            <Text style={styles.fieldLabel}>WORKOUT LOGO</Text>
            <Text style={[styles.groupPreview, { color: activeAccent }]}>{activeLogoLabel}</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.iconPickerRow}
          >
            <TouchableOpacity
              style={[
                styles.iconOptionTile,
                !iconKey && [
                  styles.iconOptionTileSelected,
                  { borderColor: activeAccent, backgroundColor: Colors.primarySoft },
                ],
              ]}
              onPress={() => setIconKey(undefined)}
              activeOpacity={0.78}
            >
              <AutoLogoIcon
                size={20}
                color={!iconKey ? activeAccent : Colors.textSecondary}
                strokeWidth={2}
              />
              <Text
                style={[
                  styles.iconOptionLabel,
                  !iconKey && [styles.iconOptionLabelSelected, { color: activeAccent }],
                ]}
              >
                Auto
              </Text>
            </TouchableOpacity>

            {SPLIT_ICON_OPTIONS.map((opt) => {
              const selected = iconKey === opt.key;
              const OptIcon = opt.icon;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[
                    styles.iconOptionTile,
                    selected && [
                      styles.iconOptionTileSelected,
                      { borderColor: activeAccent, backgroundColor: Colors.primarySoft },
                    ],
                  ]}
                  onPress={() => setIconKey(opt.key)}
                  activeOpacity={0.78}
                >
                  <OptIcon
                    size={20}
                    color={selected ? activeAccent : Colors.textSecondary}
                    strokeWidth={2}
                  />
                  <Text
                    style={[
                      styles.iconOptionLabel,
                      selected && [styles.iconOptionLabelSelected, { color: activeAccent }],
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {!routineId && targetPlanId ? (
            <TouchableOpacity
              style={styles.cycleToggleRow}
              onPress={() => setAddToActiveCycle((v) => !v)}
              activeOpacity={0.8}
            >
              <View style={[styles.cycleCheck, addToActiveCycle && styles.cycleCheckOn]}>
                {addToActiveCycle ? <Check size={12} color={Colors.buttonText} strokeWidth={3} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cycleToggleTitle}>Add to active plan cycle</Text>
                <Text style={styles.cycleToggleSub} numberOfLines={1}>
                  {targetPlanName ? `Appends day to ${targetPlanName}` : 'Includes this day in rotation & exports'}
                </Text>
              </View>
            </TouchableOpacity>
          ) : null}
        </Card>

        <View style={styles.exerciseSectionHeader}>
          <Text style={styles.sectionTitle}>EXERCISES ({routineExercises.length})</Text>
          <Button
            title="ADD EXERCISE"
            size="sm"
            icon={<Plus size={14} color={Colors.buttonText} />}
            onPress={() => setPickerVisible(true)}
          />
        </View>

        {routineExercises.map((re, index) => (
          <Card key={index} style={styles.exerciseCard}>
            <View style={styles.exCardHeader}>
              <View style={styles.exIndexBadge}>
                <Text style={styles.exIndexText}>{index + 1}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.exCardTitle}>{re.exercise?.name || re.exerciseId}</Text>
                <Text style={styles.exCardCategory}>
                  {re.exercise?.category} • {re.exercise?.equipment}
                </Text>
              </View>
              <View style={styles.exHeaderTools}>
                <TouchableOpacity
                  onPress={() => handleMoveExercise(index, -1)}
                  disabled={index === 0}
                  style={[styles.exToolBtn, index === 0 && styles.exToolBtnDisabled]}
                >
                  <ChevronUp size={15} color={index === 0 ? Colors.textDisabled : Colors.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleMoveExercise(index, 1)}
                  disabled={index === routineExercises.length - 1}
                  style={[
                    styles.exToolBtn,
                    index === routineExercises.length - 1 && styles.exToolBtnDisabled,
                  ]}
                >
                  <ChevronDown
                    size={15}
                    color={index === routineExercises.length - 1 ? Colors.textDisabled : Colors.textSecondary}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setSwapIndex(index)}
                  style={styles.exToolBtn}
                >
                  <RefreshCw size={14} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleRemoveExercise(index)} style={styles.deleteExBtn}>
                  <Trash2 size={16} color={Colors.danger} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.paramsGrid}>
              <View style={styles.paramCol}>
                <Text style={styles.paramLabel}>SETS</Text>
                <TextInput
                  style={styles.paramInput}
                  keyboardType="number-pad"
                  value={String(re.targetSets)}
                  onChangeText={(val) => updateExerciseParam(index, 'targetSets', parseInt(val, 10) || 0)}
                />
              </View>

              <View style={styles.paramCol}>
                <Text style={styles.paramLabel}>MIN REPS</Text>
                <TextInput
                  style={styles.paramInput}
                  keyboardType="number-pad"
                  value={String(re.targetRepsMin)}
                  onChangeText={(val) => updateExerciseParam(index, 'targetRepsMin', parseInt(val, 10) || 0)}
                />
              </View>

              <View style={styles.paramCol}>
                <Text style={styles.paramLabel}>MAX REPS</Text>
                <TextInput
                  style={styles.paramInput}
                  keyboardType="number-pad"
                  value={String(re.targetRepsMax)}
                  onChangeText={(val) => updateExerciseParam(index, 'targetRepsMax', parseInt(val, 10) || 0)}
                />
              </View>

              <View style={styles.paramCol}>
                <Text style={styles.paramLabel}>REST ({formatRestShort(re.restSeconds || 90)})</Text>
                <TextInput
                  style={styles.paramInput}
                  keyboardType="number-pad"
                  value={String(re.restSeconds)}
                  onChangeText={(val) => updateExerciseParam(index, 'restSeconds', parseInt(val, 10) || 0)}
                />
              </View>
            </View>

            <View style={styles.extraFields}>
              <TextInput
                style={styles.subInput}
                placeholder="Model label (e.g. Modified RPT, RPE Model)"
                placeholderTextColor={Colors.textMuted}
                value={re.model || ''}
                onChangeText={(val) => updateExerciseParam(index, 'model', val)}
              />
              <TextInput
                style={styles.subInput}
                placeholder="Progression notes / cues..."
                placeholderTextColor={Colors.textMuted}
                value={re.notes || ''}
                onChangeText={(val) => updateExerciseParam(index, 'notes', val)}
              />
            </View>
          </Card>
        ))}
      </ScrollView>

      <Modal visible={pickerVisible} transparent animationType="slide" onRequestClose={() => setPickerVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>SELECT EXERCISE</Text>
              <TouchableOpacity onPress={() => setPickerVisible(false)}>
                <X size={22} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalSearchBox}>
              <Search size={18} color={Colors.textSecondary} />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search exercise catalog..."
                placeholderTextColor={Colors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>

            <FlatList
              data={filteredPickerExercises}
              keyExtractor={(item) => item.id}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              maxToRenderPerBatch={20}
              windowSize={7}
              onEndReachedThreshold={0.4}
              onEndReached={() => {
                if (pickerLimit < allFilteredPicker.length) {
                  setPickerLimit((n) => n + ROUTINE_PICKER_PAGE_SIZE);
                }
              }}
              contentContainerStyle={{ paddingBottom: 30, gap: 8 }}
              ListFooterComponent={
                <OnlineSearchFooter
                  query={debouncedQuery}
                  existingExercises={allExercises}
                  actionLabel="Add"
                  onExerciseReady={(ex) => {
                    setAllExercises((prev) => [...prev, ex]);
                    handleAddExercise(ex);
                  }}
                />
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.pickerItem}
                  onPress={() => handleAddExercise(item)}
                  activeOpacity={0.7}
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
      <SwapExerciseModal
        visible={swapIndex !== null}
        onClose={() => setSwapIndex(null)}
        currentExercise={swapIndex !== null ? routineExercises[swapIndex]?.exercise : undefined}
        allowPermanentUpdate={false}
        onSelectSwap={(ex) => handleSwapRoutineExercise(ex)}
      />
      <KeyboardDoneBar label="Routine targets" />
    </View>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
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
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  backBtn: {
    padding: 8,
  },
  screenTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: 1,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  saveBtnText: {
    color: Colors.buttonText,
    fontWeight: '800',
    fontSize: 13,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 69, 58, 0.16)',
    borderBottomWidth: 1,
    borderBottomColor: Colors.danger,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.danger,
  },
  formScroll: {
    flex: 1,
  },
  formContent: {
    padding: 20,
    paddingBottom: 50,
    gap: 16,
  },
  sectionCard: {
    padding: 16,
    gap: 12,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  groupPreview: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  textInput: {
    backgroundColor: Colors.inputBg,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600',
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  textArea: {
    height: 60,
    textAlignVertical: 'top',
  },
  colorRow: {
    flexDirection: 'row',
    gap: 12,
  },
  colorCircle: {
    width: 32,
    height: 32,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorCircleSelected: {
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  iconPickerRow: {
    gap: 8,
    paddingVertical: 2,
  },
  iconOptionTile: {
    minWidth: 60,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  iconOptionTileSelected: {
    borderWidth: 1.5,
  },
  iconOptionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  iconOptionLabelSelected: {
    fontWeight: '800',
  },
  exerciseSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  exerciseCard: {
    padding: 14,
    gap: 10,
  },
  exCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exIndexBadge: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exIndexText: {
    color: Colors.primary,
    fontWeight: '800',
    fontSize: 12,
  },
  exCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
  },
  exCardCategory: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  deleteExBtn: {
    padding: 6,
  },
  exHeaderTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  exToolBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  exToolBtnDisabled: {
    opacity: 0.45,
  },
  cycleToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
  },
  cycleCheck: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.borderLight,
    backgroundColor: Colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cycleCheckOn: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  cycleToggleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  cycleToggleSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  paramsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  paramCol: {
    flex: 1,
  },
  paramLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginBottom: 4,
    textAlign: 'center',
  },
  paramInput: {
    backgroundColor: Colors.inputBg,
    borderRadius: 8,
    paddingVertical: 8,
    color: Colors.text,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  extraFields: {
    gap: 8,
  },
  subInput: {
    backgroundColor: Colors.inputBg,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    color: Colors.text,
    fontSize: 12,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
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
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.inputBg,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    marginBottom: 16,
    gap: 8,
  },
  modalSearchInput: {
    flex: 1,
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.cardElevated,
    padding: 14,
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
