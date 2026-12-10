import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Search, Plus, Dumbbell, X, ChevronRight, Check } from 'lucide-react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { Header } from '../components/Header';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { OnlineSearchFooter } from '../components/OnlineSearchFooter';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { filterAndRankExercises } from '../utils/exerciseSearch';
import { Exercise, MuscleGroup, EquipmentType } from '../types';

const CATALOG_PAGE_SIZE = 40;
const EQUIPMENT_OPTIONS: EquipmentType[] = [
  'Barbell',
  'Dumbbell',
  'Cable',
  'Machine',
  'Smith Machine',
  'EZ Bar',
  'Bodyweight',
  'Kettlebell',
  'Bands',
  'Other',
];

export const CatalogScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<any>();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [frequentIds, setFrequentIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<MuscleGroup | 'All'>('All');
  const [visibleLimit, setVisibleLimit] = useState(CATALOG_PAGE_SIZE);

  // Custom Exercise Modal
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<MuscleGroup>('Chest');
  const [customEquipment, setCustomEquipment] = useState<EquipmentType>('Barbell');

  const loadData = async () => {
    const [list, freq] = await Promise.all([
      ExerciseRepository.getAll(),
      ExerciseRepository.getFrequentIds(),
    ]);
    setExercises(list);
    setFrequentIds(freq);
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  useEffect(() => {
    const id = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setVisibleLimit(CATALOG_PAGE_SIZE);
    }, 80);
    return () => clearTimeout(id);
  }, [searchQuery]);

  const allFiltered = useMemo(
    () =>
      filterAndRankExercises(exercises, debouncedQuery, {
        frequentIds,
        category: selectedCategory,
        limit: debouncedQuery.trim() ? CATALOG_PAGE_SIZE : undefined,
      }),
    [exercises, debouncedQuery, frequentIds, selectedCategory]
  );

  const filteredExercises = useMemo(
    () => allFiltered.slice(0, visibleLimit),
    [allFiltered, visibleLimit]
  );

  const handleCreateCustom = async () => {
    if (!customName.trim()) return;
    await ExerciseRepository.create({
      name: customName,
      category: customCategory,
      equipment: customEquipment,
      isCustom: true,
    });
    setCustomName('');
    setCreateModalVisible(false);
    loadData();
  };

  const categories: (MuscleGroup | 'All')[] = [
    'All',
    'Chest',
    'Back',
    'Shoulders',
    'Quadriceps',
    'Hamstrings',
    'Biceps',
    'Triceps',
    'Forearms',
    'Abs',
    'Glutes',
    'Calves',
  ];

  return (
    <View style={styles.container}>
      <Header
        title="EXERCISES"
        subtitle="Exercise catalog & PR analytics"
        safeTop={!embedded}
        rightAction={{
          icon: <Plus size={20} color={Colors.primary} />,
          onPress: () => setCreateModalVisible(true),
        }}
      />

      {/* Search Input */}
      <View style={styles.searchSection}>
        <View style={styles.searchBox}>
          <Search size={18} color={Colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search exercises, muscles, equipment..."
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

        {/* Categories scroll */}
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={categories}
          keyExtractor={(item) => item}
          contentContainerStyle={{ gap: 8 }}
          renderItem={({ item }) => {
            const isSelected = selectedCategory === item;
            return (
              <TouchableOpacity
                style={[styles.categoryChip, isSelected && styles.categoryChipActive]}
                onPress={() => setSelectedCategory(item)}
              >
                {isSelected ? <Check size={12} color={Colors.primary} strokeWidth={3} /> : null}
                <Text style={[styles.categoryText, isSelected && styles.categoryTextActive]}>
                  {item}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* List */}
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
            setVisibleLimit((n) => n + CATALOG_PAGE_SIZE);
          }
        }}
        contentContainerStyle={styles.listContent}
        ListFooterComponent={
          <OnlineSearchFooter
            query={debouncedQuery}
            existingExercises={exercises}
            actionLabel="Import"
            onExerciseReady={(ex) => {
              setExercises((prev) => [ex, ...prev]);
              navigation.navigate('ExerciseDetail', { exerciseId: ex.id });
            }}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Dumbbell size={30} color={Colors.textMuted} />
            <Text style={styles.emptyTitle}>
              No exercises found{searchQuery ? ` for "${searchQuery}"` : ''} in {selectedCategory}
            </Text>
            <TouchableOpacity
              style={styles.clearFilterBtn}
              onPress={() => {
                setSearchQuery('');
                setSelectedCategory('All');
              }}
            >
              <Text style={styles.clearFilterText}>Clear filters</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.exerciseItemCard}
            onPress={() => navigation.navigate('ExerciseDetail', { exerciseId: item.id })}
            activeOpacity={0.7}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.exerciseNameText}>{item.name}</Text>
              <View style={styles.badgeRow}>
                <Badge label={item.category} variant="primary" size="sm" />
                <Badge label={item.equipment} variant="secondary" size="sm" />
                {item.isCustom ? <Badge label="CUSTOM" variant="gold" size="sm" /> : null}
              </View>
            </View>
            <ChevronRight size={18} color={Colors.textSecondary} />
          </TouchableOpacity>
        )}
      />

      {/* Create Custom Exercise Modal */}
      <Modal visible={createModalVisible} transparent animationType="slide" onRequestClose={() => setCreateModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>CREATE CUSTOM EXERCISE</Text>
              <TouchableOpacity onPress={() => setCreateModalVisible(false)}>
                <X size={22} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>EXERCISE NAME</Text>
            <TextInput
              style={styles.textInput}
              placeholder="e.g. Deficit Trap Bar Deadlift"
              placeholderTextColor={Colors.textMuted}
              value={customName}
              onChangeText={setCustomName}
            />

            <Text style={[styles.fieldLabel, { marginTop: 14 }]}>MUSCLE GROUP</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
            >
              {categories
                .filter((c): c is MuscleGroup => c !== 'All')
                .map((cat) => {
                  const active = customCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.categoryChip, active && styles.categoryChipActive]}
                      onPress={() => setCustomCategory(cat)}
                    >
                      <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>

            <Text style={[styles.fieldLabel, { marginTop: 14 }]}>EQUIPMENT</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
            >
              {EQUIPMENT_OPTIONS.map((eq) => {
                const active = customEquipment === eq;
                return (
                  <TouchableOpacity
                    key={eq}
                    style={[styles.categoryChip, active && styles.categoryChipActive]}
                    onPress={() => setCustomEquipment(eq)}
                  >
                    <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                      {eq}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Button
              title="SAVE EXERCISE"
              size="lg"
              variant="primary"
              onPress={handleCreateCustom}
              style={{ marginTop: 20 }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  searchSection: {
    paddingHorizontal: 20,
    marginBottom: 12,
    gap: 12,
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
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: Colors.cardElevated,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: Colors.cardBorder,
  },
  categoryChipActive: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
    borderWidth: 2,
  },
  categoryText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  categoryTextActive: {
    color: Colors.primary,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 110,
    gap: 10,
  },
  exerciseItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  exerciseNameText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  clearFilterBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
  },
  clearFilterText: {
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
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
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
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: Colors.inputBg,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700',
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
});
