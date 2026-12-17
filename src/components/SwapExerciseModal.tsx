import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, FlatList } from 'react-native';
import { RefreshCw, Search, X, Check, Dumbbell } from 'lucide-react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { OnlineSearchFooter } from './OnlineSearchFooter';
import { Exercise, MuscleGroup } from '../types';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { filterAndRankExercises } from '../utils/exerciseSearch';
import { Badge } from './Badge';

const SWAP_PAGE_SIZE = 40;

interface SwapExerciseModalProps {
  visible: boolean;
  onClose: () => void;
  currentExercise?: Exercise;
  allowPermanentUpdate?: boolean;
  onSelectSwap: (newExercise: Exercise, updatePlanPermanently?: boolean) => void;
}

export const SwapExerciseModal: React.FC<SwapExerciseModalProps> = ({
  visible,
  onClose,
  currentExercise,
  allowPermanentUpdate = false,
  onSelectSwap,
}) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [frequentIds, setFrequentIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'All'>('All');
  const [visibleLimit, setVisibleLimit] = useState(SWAP_PAGE_SIZE);
  // Default always resets to "This Session Only" (false) when modal opens
  const [updatePlanPermanently, setUpdatePlanPermanently] = useState(false);

  useEffect(() => {
    if (visible) {
      setVisibleLimit(SWAP_PAGE_SIZE);
      setSearchQuery('');
      setDebouncedQuery('');
      setUpdatePlanPermanently(false);
      loadExercises();
      if (currentExercise) {
        setSelectedMuscle(currentExercise.category);
      }
    }
  }, [visible, currentExercise]);

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setVisibleLimit(SWAP_PAGE_SIZE);
    }, 80);
    return () => clearTimeout(id);
  }, [searchQuery]);

  const loadExercises = async () => {
    const [list, freq] = await Promise.all([
      ExerciseRepository.getAll(),
      ExerciseRepository.getFrequentIds(),
    ]);
    setExercises(list);
    setFrequentIds(freq);
  };

  const allFiltered = useMemo(() => {
    if (!visible) return [];
    // When typing a specific query, search across ALL muscles so users aren't trapped by the auto-selected muscle chip
    const effectiveCategory = debouncedQuery.trim().length >= 2 ? 'All' : selectedMuscle;
    return filterAndRankExercises(exercises, debouncedQuery, {
      frequentIds,
      category: effectiveCategory,
      excludeId: currentExercise?.id,
      limit: debouncedQuery.trim() ? SWAP_PAGE_SIZE : undefined,
    });
  }, [visible, exercises, debouncedQuery, frequentIds, selectedMuscle, currentExercise?.id]);

  const filteredExercises = useMemo(
    () => allFiltered.slice(0, visibleLimit),
    [allFiltered, visibleLimit]
  );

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

          {allowPermanentUpdate ? (
            <View style={styles.scopeWrap}>
              <View style={styles.scopeRow}>
                <TouchableOpacity
                  style={[styles.scopeBtn, !updatePlanPermanently && styles.scopeBtnActive]}
                  onPress={() => setUpdatePlanPermanently(false)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.scopeText, !updatePlanPermanently && styles.scopeTextActive]}>
                    THIS SESSION ONLY
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.scopeBtn, updatePlanPermanently && styles.scopeBtnActive]}
                  onPress={() => setUpdatePlanPermanently(true)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.scopeText, updatePlanPermanently && styles.scopeTextActive]}>
                    UPDATE PLAN
                  </Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.scopeHint}>
                {updatePlanPermanently
                  ? 'Permanently replaces this exercise in your saved routine.'
                  : 'Swaps only for today’s session — your saved routine stays unchanged.'}
              </Text>
            </View>
          ) : null}

          {/* Muscle Filters */}
          <View style={styles.filterScrollWrapper}>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={muscleCategories}
              keyExtractor={(item) => item}
              renderItem={({ item }) => {
                const isSelected = selectedMuscle === item;
                return (
                  <TouchableOpacity
                    style={[styles.filterChip, isSelected && styles.filterChipActive]}
                    onPress={() => setSelectedMuscle(item)}
                  >
                    {isSelected ? <Check size={12} color={Colors.primary} strokeWidth={3} /> : null}
                    <Text style={[styles.filterText, isSelected && styles.filterTextActive]}>
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>

          {/* Exercise List */}
          <FlatList
            data={filteredExercises}
            keyExtractor={(item) => item.id}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            initialNumToRender={20}
            maxToRenderPerBatch={20}
            windowSize={7}
            onEndReachedThreshold={0.4}
            onEndReached={() => {
              if (visibleLimit < allFiltered.length) {
                setVisibleLimit((n) => n + SWAP_PAGE_SIZE);
              }
            }}
            contentContainerStyle={styles.listContainer}
            ListFooterComponent={
              <OnlineSearchFooter
                query={debouncedQuery}
                existingExercises={exercises}
                actionLabel="Swap"
                onExerciseReady={(ex) => {
                  setExercises((prev) => [...prev, ex]);
                  onSelectSwap(ex, allowPermanentUpdate ? updatePlanPermanently : false);
                  onClose();
                }}
              />
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.exerciseItem}
                onPress={() => {
                  onSelectSwap(item, allowPermanentUpdate ? updatePlanPermanently : false);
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
                <Text style={styles.emptyText}>
                  No exercises match{searchQuery ? ` "${searchQuery}"` : ''} in {selectedMuscle}.
                </Text>
                <TouchableOpacity
                  style={styles.clearFiltersBtn}
                  onPress={() => {
                    setSearchQuery('');
                    setSelectedMuscle('All');
                  }}
                >
                  <Text style={styles.clearFiltersBtnText}>Clear filters</Text>
                </TouchableOpacity>
              </View>
            }
          />
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'flex-end',
  },
  container: {
    height: '80%',
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    paddingTop: 20,
    paddingHorizontal: 20,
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
    borderRadius: 4,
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
  scopeWrap: {
    marginBottom: 12,
    gap: 5,
  },
  scopeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  scopeBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 4,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
  },
  scopeBtnActive: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
  },
  scopeText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.6,
  },
  scopeTextActive: {
    color: Colors.primary,
  },
  scopeHint: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  filterScrollWrapper: {
    marginBottom: 16,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: Colors.cardElevated,
    borderRadius: 8,
    marginRight: 8,
    borderWidth: 1.5,
    borderColor: Colors.cardBorder,
  },
  filterChipActive: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
    borderWidth: 2,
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
    borderRadius: 4,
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
    borderRadius: 4,
    backgroundColor: Colors.primarySoft,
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
    textAlign: 'center',
  },
  clearFiltersBtn: {
    marginTop: 4,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
  },
  clearFiltersBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
  },
});
