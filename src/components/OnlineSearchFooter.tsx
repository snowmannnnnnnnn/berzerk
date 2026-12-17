import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Globe, Plus, RotateCw, SlidersHorizontal, Sparkles } from 'lucide-react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { Badge } from './Badge';
import { EquipmentType, Exercise, MuscleGroup } from '../types';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { inferExerciseMetadata } from '../utils/exerciseSearch';
import {
  importOnlineExercise,
  OnlineExerciseCandidate,
  searchOnlineExercises,
} from '../utils/onlineExerciseSearch';

const MUSCLE_OPTIONS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Forearms',
  'Quadriceps',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Abs',
  'Cardio',
  'Full Body',
];

const EQUIPMENT_OPTIONS: EquipmentType[] = [
  'Barbell',
  'Dumbbell',
  'Cable',
  'Machine',
  'Bodyweight',
  'EZ Bar',
  'Kettlebell',
  'Smith Machine',
  'Bands',
  'Other',
];

interface OnlineSearchFooterProps {
  query: string;
  existingExercises: Exercise[];
  actionLabel?: string;
  onExerciseReady: (exercise: Exercise) => void;
}

export const OnlineSearchFooter: React.FC<OnlineSearchFooterProps> = ({
  query,
  existingExercises,
  actionLabel = 'Add',
  onExerciseReady,
}) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const trimmed = query.trim();
  const [searching, setSearching] = useState(false);
  const [hasSearchedFor, setHasSearchedFor] = useState<string>('');
  const [onlineResults, setOnlineResults] = useState<OnlineExerciseCandidate[]>([]);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<number | null>(null);
  const [creatingCustom, setCreatingCustom] = useState(false);

  const inferred = useMemo(() => inferExerciseMetadata(trimmed), [trimmed]);
  const [editingTag, setEditingTag] = useState(false);
  const [customCategory, setCustomCategory] = useState<MuscleGroup>(inferred.category);
  const [customEquipment, setCustomEquipment] = useState<EquipmentType>(inferred.equipment);

  // Reset online results and tag defaults whenever the query changes
  useEffect(() => {
    setOnlineResults([]);
    setOnlineError(null);
    setHasSearchedFor('');
    setCustomCategory(inferred.category);
    setCustomEquipment(inferred.equipment);
  }, [trimmed, inferred.category, inferred.equipment]);

  if (trimmed.length < 2) return null;

  const handleSearchOnline = async () => {
    setSearching(true);
    setOnlineError(null);
    const localNames = new Set(
      existingExercises.map((e) => e.name.toLowerCase().replace(/[^a-z0-9]/g, ''))
    );
    const { results, error } = await searchOnlineExercises(trimmed, localNames, 12);
    setOnlineResults(results);
    setOnlineError(error || null);
    setHasSearchedFor(trimmed);
    setSearching(false);
  };

  const handleImportCandidate = async (candidate: OnlineExerciseCandidate) => {
    setImportingId(candidate.remoteId);
    try {
      const saved = await importOnlineExercise(candidate);
      onExerciseReady(saved);
    } finally {
      setImportingId(null);
    }
  };

  const handleQuickCreateCustom = async () => {
    setCreatingCustom(true);
    try {
      const titleCased = trimmed
        .split(/\s+/)
        .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : ''))
        .join(' ');
      const created = await ExerciseRepository.create({
        name: titleCased,
        category: customCategory,
        equipment: customEquipment,
        movementPattern: inferred.movementPattern,
        isCustom: true,
      });
      onExerciseReady(created);
    } finally {
      setCreatingCustom(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerLabel}>CAN'T FIND IT?</Text>
        <View style={styles.dividerLine} />
      </View>

      {/* Tier 2: Free Online Directory Search */}
      {hasSearchedFor !== trimmed ? (
        <TouchableOpacity
          style={styles.onlineBtn}
          onPress={handleSearchOnline}
          disabled={searching}
          activeOpacity={0.8}
        >
          {searching ? (
            <ActivityIndicator size="small" color={Colors.sky} />
          ) : (
            <Globe size={16} color={Colors.sky} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.onlineBtnTitle}>
              {searching ? 'Searching online directory...' : `Search Online for "${trimmed}"`}
            </Text>
            <Text style={styles.onlineBtnSub}>
              Free community catalog · 1-tap permanent import
            </Text>
          </View>
        </TouchableOpacity>
      ) : (
        <View style={styles.resultsBox}>
          <View style={styles.resultsHeader}>
            <Globe size={13} color={Colors.sky} />
            <Text style={styles.resultsHeaderText}>
              ONLINE MATCHES ({onlineResults.length})
            </Text>
          </View>

          {onlineError ? (
            <View style={styles.errorRow}>
              <Text style={[styles.errorText, { flex: 1 }]}>{onlineError}</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={handleSearchOnline}
                disabled={searching}
                activeOpacity={0.8}
              >
                {searching ? (
                  <ActivityIndicator size="small" color={Colors.sky} />
                ) : (
                  <>
                    <RotateCw size={12} color={Colors.sky} />
                    <Text style={styles.retryBtnText}>Retry</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : onlineResults.length === 0 ? (
            <Text style={styles.emptyOnlineText}>
              No extra online matches for "{trimmed}".
            </Text>
          ) : (
            <View style={{ gap: 8 }}>
              {onlineResults.map((item) => {
                const isImporting = importingId === item.remoteId;
                return (
                  <TouchableOpacity
                    key={item.remoteId}
                    style={styles.onlineItem}
                    onPress={() => handleImportCandidate(item)}
                    disabled={isImporting}
                    activeOpacity={0.75}
                  >
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.onlineItemName}>{item.name}</Text>
                      <View style={styles.badgeRow}>
                        <Badge label={item.category} variant="info" size="sm" />
                        <Badge label={item.equipment} variant="secondary" size="sm" />
                      </View>
                    </View>
                    <View style={styles.importPill}>
                      {isImporting ? (
                        <ActivityIndicator size="small" color={Colors.primary} />
                      ) : (
                        <>
                          <Plus size={13} color={Colors.primary} />
                          <Text style={styles.importPillText}>{actionLabel}</Text>
                        </>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      )}

      {/* Tier 3: Instant Custom Exercise Creation with Inline Tag Picker */}
      <View style={styles.customWrapper}>
        <View style={styles.customBtn}>
          <TouchableOpacity
            style={styles.customCreateArea}
            onPress={handleQuickCreateCustom}
            disabled={creatingCustom}
            activeOpacity={0.8}
          >
            <Sparkles size={15} color={Colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.customBtnTitle}>
                Create "{trimmed}" as Custom Exercise
              </Text>
              <Text style={styles.customBtnSub}>
                Tagged: {customCategory} · {customEquipment}
              </Text>
            </View>
            {creatingCustom ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <Plus size={17} color={Colors.primary} />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.editTagBtn, editingTag && styles.editTagBtnActive]}
            onPress={() => setEditingTag((v) => !v)}
            hitSlop={6}
            activeOpacity={0.8}
          >
            <SlidersHorizontal size={12} color={editingTag ? Colors.buttonText : Colors.primary} />
            <Text style={[styles.editTagText, editingTag && styles.editTagTextActive]}>
              {editingTag ? 'Done' : 'Edit tag'}
            </Text>
          </TouchableOpacity>
        </View>

        {editingTag ? (
          <View style={styles.tagPickerBox}>
            <Text style={styles.tagPickerLabel}>MUSCLE GROUP</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tagRow}
            >
              {MUSCLE_OPTIONS.map((m) => {
                const selected = customCategory === m;
                return (
                  <TouchableOpacity
                    key={m}
                    style={[styles.tagChip, selected && styles.tagChipSelected]}
                    onPress={() => setCustomCategory(m)}
                  >
                    <Text style={[styles.tagChipText, selected && styles.tagChipTextSelected]}>
                      {m}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.tagPickerLabel}>EQUIPMENT</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tagRow}
            >
              {EQUIPMENT_OPTIONS.map((eq) => {
                const selected = customEquipment === eq;
                return (
                  <TouchableOpacity
                    key={eq}
                    style={[styles.tagChip, selected && styles.tagChipSelected]}
                    onPress={() => setCustomEquipment(eq)}
                  >
                    <Text style={[styles.tagChipText, selected && styles.tagChipTextSelected]}>
                      {eq}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        ) : null}
      </View>
    </View>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
  wrapper: {
    marginTop: 14,
    gap: 10,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.cardBorder,
  },
  dividerLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.8,
  },
  onlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 4,
    backgroundColor: Colors.accentSoft,
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  onlineBtnTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.sky,
  },
  onlineBtnSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  resultsBox: {
    gap: 8,
    padding: 10,
    borderRadius: 6,
    backgroundColor: Colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resultsHeaderText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.sky,
    letterSpacing: 0.7,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 17,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 4,
    backgroundColor: Colors.accentSoft,
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  retryBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.sky,
  },
  emptyOnlineText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  onlineItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  onlineItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  importPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
  },
  importPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  customWrapper: {
    borderRadius: 4,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    overflow: 'hidden',
  },
  customBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  customCreateArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  editTagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 4,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
  },
  editTagBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  editTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
  },
  editTagTextActive: {
    color: Colors.buttonText,
  },
  tagPickerBox: {
    paddingHorizontal: 12,
    paddingBottom: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.primaryBorder,
    backgroundColor: Colors.card,
    gap: 6,
  },
  tagPickerLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.8,
    marginTop: 2,
  },
  tagRow: {
    gap: 6,
    paddingVertical: 2,
  },
  tagChip: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 4,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  tagChipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  tagChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  tagChipTextSelected: {
    color: Colors.buttonText,
    fontWeight: '800',
  },
  customBtnTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
  customBtnSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
