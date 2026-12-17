import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Keyboard } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Award, ChevronRight, History, Trophy, Save, SlidersHorizontal } from 'lucide-react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { ChartLine } from '../components/ChartLine';
import { KeyboardDoneBar } from '../components/KeyboardDoneBar';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { PRRepository } from '../database/repositories/prRepository';
import {
  ExerciseSessionHistoryItem,
  formatSessionSetsLine,
  WorkoutLogRepository,
} from '../database/repositories/workoutLogRepository';
import { formatShortSessionDate } from '../utils/dateUtils';
import { calculateRepMax } from '../utils/prCalculator';
import { Exercise, PersonalRecord } from '../types';

export const ExerciseDetailScreen: React.FC = () => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const exerciseId = route.params?.exerciseId || 'ex_bench_press';

  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [prs, setPrs] = useState<PersonalRecord[]>([]);
  const [historyData, setHistoryData] = useState<{ date: string; value: number }[]>([]);
  const [sessions, setSessions] = useState<ExerciseSessionHistoryItem[]>([]);
  const [personalNoteInput, setPersonalNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteSavedMsg, setNoteSavedMsg] = useState(false);

  useEffect(() => {
    loadData();
  }, [exerciseId]);

  const loadData = async () => {
    const [ex, records, history, sessionItems] = await Promise.all([
      ExerciseRepository.getById(exerciseId),
      PRRepository.getByExercise(exerciseId),
      WorkoutLogRepository.getExerciseHistory(exerciseId),
      WorkoutLogRepository.getExerciseSessionHistory(exerciseId, 30),
    ]);

    setExercise(ex);
    setPersonalNoteInput(ex?.personalNote || '');
    setNoteSavedMsg(false);
    setPrs(records);
    setHistoryData(
      history.map((h) => ({
        date: h.date,
        value: h.estimated1RM,
      }))
    );
    setSessions(sessionItems);
  };

  const handleSavePersonalNote = async () => {
    if (!exercise || savingNote) return;
    setSavingNote(true);
    setNoteSavedMsg(false);
    Keyboard.dismiss();
    try {
      const cleaned = await ExerciseRepository.updatePersonalNote(exercise.id, personalNoteInput);
      setExercise((prev) => (prev ? { ...prev, personalNote: cleaned } : prev));
      setPersonalNoteInput(cleaned || '');
      setNoteSavedMsg(true);
      setTimeout(() => setNoteSavedMsg(false), 2000);
    } finally {
      setSavingNote(false);
    }
  };

  const best1RM = prs.find((p) => p.prType === 'best_1rm')?.value || 0;
  const heaviestWeight = prs.find((p) => p.prType === 'heaviest_weight')?.value || 0;

  const repMaxRows = [
    { reps: 1, label: '1RM (Max)', weight: best1RM },
    { reps: 3, label: '3RM (Heavy Triple)', weight: calculateRepMax(best1RM, 3) },
    { reps: 5, label: '5RM (Strength)', weight: calculateRepMax(best1RM, 5) },
    { reps: 8, label: '8RM (Hypertrophy)', weight: calculateRepMax(best1RM, 8) },
    { reps: 10, label: '10RM (Endurance)', weight: calculateRepMax(best1RM, 10) },
  ];

  return (
    <View style={styles.container}>
      {/* Top Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(14, insets.top + 8) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <ArrowLeft size={20} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>EXERCISE PROFILE</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView style={styles.scrollList} contentContainerStyle={styles.scrollContent}>
        {/* Main Exercise Info */}
        <Card style={styles.infoCard} glow>
          <Text style={styles.exTitle}>{exercise?.name || 'Exercise'}</Text>
          <View style={styles.badgeRow}>
            {exercise ? (
              <>
                <Badge label={exercise.category} variant="primary" />
                <Badge label={exercise.equipment} variant="secondary" />
                {exercise.movementPattern ? <Badge label={exercise.movementPattern} variant="info" /> : null}
              </>
            ) : null}
          </View>

          {exercise?.instructions ? (
            <Text style={styles.instructionsText}>{exercise.instructions}</Text>
          ) : null}
        </Card>

        {/* Sticky Machine / Setup Note */}
        <Card style={styles.setupCard}>
          <View style={styles.setupHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <SlidersHorizontal size={16} color={Colors.primary} />
              <Text style={styles.setupTitle}>MY MACHINE / SETUP NOTE</Text>
            </View>
            {noteSavedMsg ? <Text style={styles.savedChip}>SAVED</Text> : null}
          </View>
          <TextInput
            style={styles.setupInput}
            placeholder="e.g. Seat notch 3 · Pin 4 · Narrow neutral grip"
            placeholderTextColor={Colors.textMuted}
            multiline
            value={personalNoteInput}
            onChangeText={(t) => {
              setPersonalNoteInput(t);
              if (noteSavedMsg) setNoteSavedMsg(false);
            }}
          />
          <View style={styles.setupActions}>
            <Text style={styles.setupHint}>Follows this exercise across all workouts &amp; plans</Text>
            <Button
              title={savingNote ? 'Saving...' : 'Save Note'}
              size="sm"
              variant="primary"
              icon={<Save size={13} color={Colors.buttonText} />}
              loading={savingNote}
              onPress={handleSavePersonalNote}
            />
          </View>
        </Card>

        {/* PR Milestones Card */}
        <Card style={styles.prCard}>
          <View style={styles.prCardHeader}>
            <Trophy size={18} color={Colors.gold} />
            <Text style={styles.prCardTitle}>PERSONAL RECORDS</Text>
          </View>

          <View style={styles.prGrid}>
            <View style={styles.prStatBox}>
              <Text style={styles.prStatLabel}>BEST ESTIMATED 1RM</Text>
              <Text style={styles.prStatValue}>
                {best1RM > 0 ? `${best1RM} kg` : '—'}
              </Text>
            </View>

            <View style={styles.prStatBox}>
              <Text style={styles.prStatLabel}>HEAVIEST LIFTED</Text>
              <Text style={styles.prStatValue}>
                {heaviestWeight > 0 ? `${heaviestWeight} kg` : '—'}
              </Text>
            </View>
          </View>
        </Card>

        {/* Strength Progression Chart */}
        <Card style={styles.chartCard}>
          <Text style={styles.chartHeaderTitle}>ESTIMATED 1RM PROGRESSION</Text>
          <ChartLine
            data={historyData}
            height={180}
            color={Colors.primary}
            unit="kg"
          />
        </Card>

        {/* Past Sessions Log */}
        <View style={styles.sessionsHeaderRow}>
          <View style={styles.sessionsTitleGroup}>
            <History size={14} color={Colors.textSecondary} />
            <Text style={styles.sectionHeader}>PAST SESSIONS</Text>
          </View>
          <Text style={styles.sessionsCountText}>{sessions.length} logged</Text>
        </View>

        {sessions.length === 0 ? (
          <Card style={styles.emptySessionsCard}>
            <Text style={styles.emptySessionsText}>
              No sessions logged for this exercise yet.
            </Text>
          </Card>
        ) : (
          <Card style={styles.sessionsCard}>
            {sessions.map((s, idx) => (
              <TouchableOpacity
                key={s.workoutLogId}
                style={[styles.sessionRow, idx > 0 && styles.tableRowBorder]}
                activeOpacity={0.75}
                onPress={() =>
                  navigation.navigate('CalendarDay', {
                    dateString: s.date,
                    editLogId: s.workoutLogId,
                  })
                }
              >
                <View style={styles.sessionTopRow}>
                  <Text style={styles.sessionTitle} numberOfLines={1}>
                    {formatShortSessionDate(s.date)} · {s.workoutName}
                  </Text>
                  <View style={styles.sessionMetaRight}>
                    {s.hasPr ? (
                      <View style={styles.sessionPrChip}>
                        <Award size={10} color={Colors.gold} />
                        <Text style={styles.sessionPrText}>PR</Text>
                      </View>
                    ) : null}
                    {s.best1RM > 0 ? (
                      <Text style={styles.sessionE1rm}>e1RM {s.best1RM} kg</Text>
                    ) : null}
                    <ChevronRight size={14} color={Colors.textMuted} />
                  </View>
                </View>

                <Text style={styles.sessionSetsLine}>
                  {formatSessionSetsLine(s.sets)}
                </Text>
              </TouchableOpacity>
            ))}
          </Card>
        )}

        {/* Rep Max Breakdown Table */}
        <Text style={styles.sectionHeader}>CALCULATED REP MAXES</Text>
        <Card style={styles.tableCard}>
          {repMaxRows.map((row, idx) => (
            <View key={idx} style={[styles.tableRow, idx > 0 && styles.tableRowBorder]}>
              <Text style={styles.tableLabel}>{row.label}</Text>
              <Text style={styles.tableValue}>
                {row.weight > 0 ? `${row.weight} kg` : '—'}
              </Text>
            </View>
          ))}
        </Card>
      </ScrollView>
      <KeyboardDoneBar label="Setup Note" />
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
  },
  scrollList: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  infoCard: {
    padding: 18,
    gap: 12,
  },
  exTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.text,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  instructionsText: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 22,
    maxWidth: 520,
    marginTop: 4,
  },
  prCard: {
    padding: 16,
  },
  prCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  prCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.gold,
    letterSpacing: 0.5,
  },
  prGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  prStatBox: {
    flex: 1,
    backgroundColor: Colors.cardElevated,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  prStatLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  prStatValue: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
  },
  chartCard: {
    padding: 18,
  },
  chartHeaderTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 1,
    marginTop: 4,
  },
  tableCard: {
    padding: 14,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  tableRowBorder: {
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
  },
  tableLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  tableValue: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primary,
  },
  setupCard: {
    padding: 16,
    gap: 10,
  },
  setupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  setupTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0.7,
  },
  savedChip: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.success,
    letterSpacing: 0.8,
  },
  setupInput: {
    minHeight: 68,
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
  setupActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  setupHint: {
    flex: 1,
    fontSize: 11,
    color: Colors.textMuted,
  },
  sessionsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sessionsTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sessionsCountText: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    color: Colors.textMuted,
  },
  emptySessionsCard: {
    padding: 16,
    alignItems: 'center',
  },
  emptySessionsText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  sessionsCard: {
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  sessionRow: {
    paddingVertical: 12,
    gap: 4,
  },
  sessionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sessionTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  sessionMetaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sessionPrChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.goldGlow,
    borderWidth: 1,
    borderColor: Colors.gold,
    borderRadius: 3,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  sessionPrText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 9,
    color: Colors.gold,
  },
  sessionE1rm: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },
  sessionSetsLine: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
