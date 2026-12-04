import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, FlatList } from 'react-native';
import { RefreshCw, Search, X, Check, Dumbbell } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Exercise, MuscleGroup } from '../types';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { Badge } from './Badge';

interface SwapExerciseModalProps {
  visible: boolean;
  onClose: () => void;
  currentExercise?: Exercise;
  onSelectSwap: (newExercise: Exercise) => void;
}

export const SwapExerciseModal: React.FC<SwapExerciseModalProps> = ({
  visible,
  onClose,
  currentExercise,
  onSelectSwap,
}) => {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'All'>('All');

  useEffect(() => {
    if (visible) {
      loadExercises();
      if (currentExercise) {
        setSelectedMuscle(currentExercise.category);
      }
    }
  }, [visible, currentExercise]);

  const loadExercises = async () => {
    const list = await ExerciseRepository.getAll();
    setExercises(list);
  };

  const filteredExercises = exercises.filter((ex) => {
    const matchesMuscle = selectedMuscle === 'All' || ex.category === selectedMuscle;
    const matchesSearch =
      ex.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ex.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ex.secondaryMuscles && ex.secondaryMuscles.toLowerCase().includes(searchQuery.toLowerCase()));
    const isNotCurrent = currentExercise ? ex.id !== currentExercise.id : true;
    return matchesMuscle && matchesSearch && isNotCurrent;
  });

  const muscleCategories: (MuscleGroup | 'All')[] = [
    'All',
    'Chest',
    'Back',
    'Shoulders',
    'Quadriceps',
    'Hamstrings',
    'Biceps',
    'Triceps',
    'Abs',
    'Glutes',
    'Calves',
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <RefreshCw size={20} color={Colors.primary} />
              <View>
                <Text style={styles.headerTitle}>SWAP EXERCISE</Text>
                {currentExercise ? (
                  <Text style={styles.headerSubtitle}>Replacing: {currentExercise.name}</Text>
                ) : null}
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={22} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Search Input */}
          <View style={styles.searchBox}>
            <Search size={18} color={Colors.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search substitute exercise..."
              placeholderTextColor={Colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={16} color={Colors.textSecondary} />
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Muscle Filters */}
          <View style={styles.filterScrollWrapper}>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={muscleCategories}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.filterChip, selectedMuscle === item && styles.filterChipActive]}
                  onPress={() => setSelectedMuscle(item)}
                >
                  <Text style={[styles.filterText, selectedMuscle === item && styles.filterTextActive]}>
                    {item}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>

          {/* Exercise List */}
          <FlatList
            data={filteredExercises}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContainer}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.exerciseItem}
                onPress={() => {
                  onSelectSwap(item);
                  onClose();
                }}
                activeOpacity={0.7}
              >
                <View style={styles.exerciseInfo}>
                  <Text style={styles.exerciseName}>{item.name}</Text>
                  <View style={styles.badgeRow}>
                    <Badge label={item.category} variant="primary" size="sm" />
                    <Badge label={item.equipment} variant="secondary" size="sm" />
                    {item.movementPattern ? (
                      <Badge label={item.movementPattern} variant="info" size="sm" />
                    ) : null}
                  </View>
                </View>
                <View style={styles.selectArrow}>
                  <RefreshCw size={16} color={Colors.primary} />
                </View>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Dumbbell size={32} color={Colors.textMuted} />
                <Text style={styles.emptyText}>No matching exercises found.</Text>
              </View>
            }
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'flex-end',
  },
  container: {
    height: '80%',
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 20,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 12,
    color: Colors.primary,
    fontWeight: '600',
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.inputBg,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    marginBottom: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  filterScrollWrapper: {
    marginBottom: 16,
  },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: Colors.cardElevated,
    borderRadius: 8,
    marginRight: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  filterChipActive: {
    backgroundColor: 'rgba(255, 59, 48, 0.2)',
    borderColor: Colors.primary,
  },
  filterText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  filterTextActive: {
    color: Colors.primary,
  },
  listContainer: {
    paddingBottom: 40,
    gap: 10,
  },
  exerciseItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.cardElevated,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  selectArrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 59, 48, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
});
