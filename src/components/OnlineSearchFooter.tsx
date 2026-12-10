import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Globe, Plus, Sparkles } from 'lucide-react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { Badge } from './Badge';
import { Exercise } from '../types';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { inferExerciseMetadata } from '../utils/exerciseSearch';
import {
  importOnlineExercise,
  OnlineExerciseCandidate,
  searchOnlineExercises,
} from '../utils/onlineExerciseSearch';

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

  // Reset online results whenever the query changes significantly
  useEffect(() => {
    if (trimmed !== hasSearchedFor) {
      setOnlineResults([]);
      setOnlineError(null);
      setHasSearchedFor('');
    }
  }, [trimmed, hasSearchedFor]);

  if (trimmed.length < 2) return null;

  const inferred = inferExerciseMetadata(trimmed);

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
        category: inferred.category,
        equipment: inferred.equipment,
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
            <Text style={styles.errorText}>{onlineError}</Text>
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

      {/* Tier 3: Instant Custom Exercise Creation */}
      <TouchableOpacity
        style={styles.customBtn}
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
            Auto-tagged: {inferred.category} · {inferred.equipment}
          </Text>
        </View>
        {creatingCustom ? (
          <ActivityIndicator size="small" color={Colors.primary} />
        ) : (
          <Plus size={17} color={Colors.primary} />
        )}
      </TouchableOpacity>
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
    borderRadius: 12,
    backgroundColor: 'rgba(158, 216, 245, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(158, 216, 245, 0.32)',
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
    borderRadius: 12,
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
  errorText: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 17,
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
  customBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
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
