import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, Modal, FlatList } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Save, Plus, Trash2, ArrowLeft, Dumbbell, Clock, Flame, ChevronDown, Check, Search, X } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { Exercise, RoutineExercise, Routine } from '../types';

export const RoutineEditorScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const routineId = route.params?.routineId;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [targetSplit, setTargetSplit] = useState('Full Body');
  const [colorHex, setColorHex] = useState('#FF3B30');
  const [routineExercises, setRoutineExercises] = useState<
    (Omit<RoutineExercise, 'id' | 'routineId'> & { exercise?: Exercise })[]
  >([]);

  // Exercise Picker Modal state
  const [pickerVisible, setPickerVisible] = useState(false);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadData();
  }, [routineId]);

  const loadData = async () => {
    const exercises = await ExerciseRepository.getAll();
    setAllExercises(exercises);

    if (routineId) {
      const routine = await RoutineRepository.getById(routineId);
      if (routine) {
        setName(routine.name);
        setDescription(routine.description || '');
        setTargetSplit(routine.targetSplit || 'Full Body');
        setColorHex(routine.colorHex || '#FF3B30');
        setRoutineExercises(
          (routine.exercises || []).map((re) => ({
            exerciseId: re.exerciseId,
            orderIndex: re.orderIndex,
            targetSets: re.targetSets,
            targetRepsMin: re.targetRepsMin,
            targetRepsMax: re.targetRepsMax,
            targetRpe: re.targetRpe,
            restSeconds: re.restSeconds,
            notes: re.notes,
            exercise: re.exercise,
          }))
        );
      }
    }
  };

  const handleAddExercise = (exercise: Exercise) => {
    setRoutineExercises((prev) => [
      ...prev,
      {
        exerciseId: exercise.id,
        orderIndex: prev.length,
        targetSets: 3,
        targetRepsMin: 8,
        targetRepsMax: 12,
        targetRpe: 8,
        restSeconds: 90,
        notes: '',
        exercise,
      },
    ]);
    setPickerVisible(false);
  };

  const handleRemoveExercise = (index: number) => {
    setRoutineExercises((prev) => prev.filter((_, i) => i !== index));
  };

  const updateExerciseParam = (index: number, field: string, value: any) => {
    setRoutineExercises((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Missing Name', 'Please provide a name for this routine template.');
      return;
    }
    if (routineExercises.length === 0) {
      Alert.alert('No Exercises', 'Please add at least one exercise to this routine.');
      return;
    }

    await RoutineRepository.save({
      id: routineId,
      name,
      description,
      targetSplit,
      colorHex,
      exercises: routineExercises.map((re, idx) => ({
        exerciseId: re.exerciseId,
        orderIndex: idx,
        targetSets: Number(re.targetSets) || 3,
        targetRepsMin: Number(re.targetRepsMin) || 8,
        targetRepsMax: Number(re.targetRepsMax) || 12,
        targetRpe: Number(re.targetRpe) || 8,
        restSeconds: Number(re.restSeconds) || 90,
        notes: re.notes || '',
      })),
    });

    navigation.goBack();
  };

  const splitOptions = ['Push', 'Pull', 'Legs', 'Upper', 'Lower', 'Full Body', 'Arms & Shoulders', 'Core & Cardio'];
  const colorOptions = ['#FF3B30', '#FF9500', '#FFD60A', '#30D158', '#0A84FF', '#BF5AF2'];

  const filteredPickerExercises = allExercises.filter(
    (e) =>
      e.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <ArrowLeft size={20} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>{routineId ? 'EDIT ROUTINE' : 'NEW ROUTINE'}</Text>
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Save size={18} color={Colors.buttonText} />
          <Text style={styles.saveBtnText}>SAVE</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.formScroll} contentContainerStyle={styles.formContent}>
        {/* Template Metadata */}
        <Card style={styles.sectionCard}>
          <Text style={styles.fieldLabel}>ROUTINE NAME</Text>
          <TextInput
            style={styles.textInput}
            placeholder="e.g. Heavy Push Day (Chest & Delts)"
            placeholderTextColor={Colors.textMuted}
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.fieldLabel}>DESCRIPTION & GOALS</Text>
          <TextInput
            style={[styles.textInput, styles.textArea]}
            placeholder="Focus on progressive overload on bench press and overhead lockout..."
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={2}
            value={description}
            onChangeText={setDescription}
          />

          {/* Split Selection */}
          <Text style={styles.fieldLabel}>TARGET SPLIT</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.splitRow}>
            {splitOptions.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={[styles.splitChip, targetSplit === opt && styles.splitChipActive]}
                onPress={() => setTargetSplit(opt)}
              >
                <Text style={[styles.splitChipText, targetSplit === opt && styles.splitChipTextActive]}>
                  {opt}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Color Picker */}
          <Text style={styles.fieldLabel}>COLOR THEME</Text>
          <View style={styles.colorRow}>
            {colorOptions.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.colorCircle, { backgroundColor: c }, colorHex === c && styles.colorCircleSelected]}
                onPress={() => setColorHex(c)}
              >
                {colorHex === c ? <Check size={14} color="#000000" /> : null}
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        {/* Exercises Section */}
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
                <Text style={styles.exCardTitle}>{re.exercise?.name || 'Exercise'}</Text>
                <Text style={styles.exCardCategory}>{re.exercise?.category} • {re.exercise?.equipment}</Text>
              </View>
              <TouchableOpacity onPress={() => handleRemoveExercise(index)} style={styles.deleteExBtn}>
                <Trash2 size={16} color={Colors.danger} />
              </TouchableOpacity>
            </View>

            {/* Target Parameters */}
            <View style={styles.paramsGrid}>
              <View style={styles.paramCol}>
                <Text style={styles.paramLabel}>SETS</Text>
                <TextInput
                  style={styles.paramInput}
                  keyboardType="numeric"
                  value={String(re.targetSets)}
                  onChangeText={(val) => updateExerciseParam(index, 'targetSets', parseInt(val) || 0)}
                />
              </View>

              <View style={styles.paramCol}>
                <Text style={styles.paramLabel}>MIN REPS</Text>
                <TextInput
                  style={styles.paramInput}
                  keyboardType="numeric"
                  value={String(re.targetRepsMin)}
                  onChangeText={(val) => updateExerciseParam(index, 'targetRepsMin', parseInt(val) || 0)}
                />
              </View>

              <View style={styles.paramCol}>
                <Text style={styles.paramLabel}>MAX REPS</Text>
                <TextInput
                  style={styles.paramInput}
                  keyboardType="numeric"
                  value={String(re.targetRepsMax)}
                  onChangeText={(val) => updateExerciseParam(index, 'targetRepsMax', parseInt(val) || 0)}
                />
              </View>

              <View style={styles.paramCol}>
                <Text style={styles.paramLabel}>REST (SEC)</Text>
                <TextInput
                  style={styles.paramInput}
                  keyboardType="numeric"
                  value={String(re.restSeconds)}
                  onChangeText={(val) => updateExerciseParam(index, 'restSeconds', parseInt(val) || 0)}
                />
              </View>
            </View>
          </Card>
        ))}
      </ScrollView>

      {/* Exercise Picker Modal */}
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
              contentContainerStyle={{ paddingBottom: 30, gap: 8 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.pickerItem}
                  onPress={() => handleAddExercise(item)}
                  activeOpacity={0.7}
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
    borderRadius: 8,
  },
  saveBtnText: {
    color: Colors.buttonText,
    fontWeight: '800',
    fontSize: 13,
  },
  formScroll: {
    flex: 1,
  },
  formContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  sectionCard: {
    padding: 16,
    gap: 12,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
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
  splitRow: {
    gap: 8,
  },
  splitChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: Colors.cardElevated,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  splitChipActive: {
    backgroundColor: 'rgba(255, 59, 48, 0.2)',
    borderColor: Colors.primary,
  },
  splitChipText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  splitChipTextActive: {
    color: Colors.primary,
  },
  colorRow: {
    flexDirection: 'row',
    gap: 12,
  },
  colorCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorCircleSelected: {
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  exerciseSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  exerciseCard: {
    padding: 14,
  },
  exCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  exIndexBadge: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 59, 48, 0.15)',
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
  paramsGrid: {
    flexDirection: 'row',
    gap: 10,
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
    borderRadius: 12,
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
