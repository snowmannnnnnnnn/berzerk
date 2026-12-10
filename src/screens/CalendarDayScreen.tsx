import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Award,
  Check,
  Clock,
  Dumbbell,
  Edit3,
  Plus,
  Trash2,
  X,
  Zap,
} from 'lucide-react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { GlassSurface } from '../components/GlassSurface';
import { KeyboardDoneBar, useKeyboardHeight } from '../components/KeyboardDoneBar';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { ExerciseRepository } from '../database/repositories/exerciseRepository';
import { PRRepository } from '../database/repositories/prRepository';
import { CycleRepository } from '../database/repositories/cycleRepository';
import { syncBerzerkWidgets } from '../widgets/syncWidgets';
import { formatFriendlyDate } from '../utils/dateUtils';
import { Exercise, SetLog, WorkoutLog } from '../types';

interface EditableSetRow {
  id?: string;
  exerciseId: string;
  weight: string;
  reps: string;
}

interface EditableExerciseGroup {
  exerciseId: string;
  exerciseName: string;
  sets: EditableSetRow[];
}

export const CalendarDayScreen: React.FC = () => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();

  const dateString: string = route.params?.dateString || '';
  const initialEditLogId: string | undefined = route.params?.editLogId;

  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [exerciseNameMap, setExerciseNameMap] = useState<Map<string, string>>(new Map());
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [draftGroups, setDraftGroups] = useState<EditableExerciseGroup[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<WorkoutLog | null>(null);

  const groupSetsByExercise = (sets: SetLog[], nameMap: Map<string, string>) => {
    const groups: { exerciseId: string; exerciseName: string; sets: SetLog[] }[] = [];
    const map = new Map<string, { exerciseId: string; exerciseName: string; sets: SetLog[] }>();
    for (const s of sets) {
      let grp = map.get(s.exerciseId);
      if (!grp) {
        grp = {
          exerciseId: s.exerciseId,
          exerciseName: nameMap.get(s.exerciseId) || s.exerciseId,
          sets: [],
        };
        map.set(s.exerciseId, grp);
        groups.push(grp);
      }
      grp.sets.push(s);
    }
    return groups;
  };

  const startEditingLog = (log: WorkoutLog, nameMap: Map<string, string>) => {
    const grouped = groupSetsByExercise(log.sets || [], nameMap);
    setDraftGroups(
      grouped.map((g) => ({
        exerciseId: g.exerciseId,
        exerciseName: g.exerciseName,
        sets: g.sets.map((s) => ({
          id: s.id,
          exerciseId: s.exerciseId,
          weight: String(s.weight),
          reps: String(s.reps),
        })),
      }))
    );
    setEditingLogId(log.id);
  };

  const load = async (autoEditId?: string) => {
    const [dayLogs, nameMap] = await Promise.all([
      WorkoutLogRepository.getLogsForDate(dateString),
      ExerciseRepository.getNameMap(),
    ]);
    setLogs(dayLogs);
    setExerciseNameMap(nameMap);

    if (autoEditId) {
      const target = dayLogs.find((l) => l.id === autoEditId);
      if (target) {
        startEditingLog(target, nameMap);
      }
    }
  };

  useFocusEffect(
    useCallback(() => {
      load(initialEditLogId);
    }, [dateString, initialEditLogId])
  );

  useEffect(() => {
    if (!initialEditLogId && editingLogId && !logs.some((l) => l.id === editingLogId)) {
      setEditingLogId(null);
    }
  }, [logs, editingLogId, initialEditLogId]);

  const handleUpdateDraft = (
    gIdx: number,
    sIdx: number,
    field: 'weight' | 'reps',
    val: string
  ) => {
    setDraftGroups((prev) =>
      prev.map((grp, i) =>
        i !== gIdx
          ? grp
          : {
              ...grp,
              sets: grp.sets.map((st, j) => (j !== sIdx ? st : { ...st, [field]: val })),
            }
      )
    );
  };

  const handleAddDraftSet = (gIdx: number) => {
    setDraftGroups((prev) =>
      prev.map((grp, i) => {
        if (i !== gIdx) return grp;
        const last = grp.sets[grp.sets.length - 1];
        return {
          ...grp,
          sets: [
            ...grp.sets,
            {
              exerciseId: grp.exerciseId,
              weight: last?.weight ?? '0',
              reps: last?.reps ?? '8',
            },
          ],
        };
      })
    );
  };

  const handleRemoveDraftSet = (gIdx: number, sIdx: number) => {
    setDraftGroups((prev) =>
      prev.map((grp, i) => {
        if (i !== gIdx || grp.sets.length <= 1) return grp;
        return {
          ...grp,
          sets: grp.sets.filter((_, j) => j !== sIdx),
        };
      })
    );
  };

  const handleSaveStats = async () => {
    if (!editingLogId || saving) return;
    setSaving(true);
    try {
      const payload: {
        id?: string;
        exerciseId: string;
        setNumber: number;
        weight: number;
        reps: number;
      }[] = [];

      for (const grp of draftGroups) {
        grp.sets.forEach((st, idx) => {
          const weight = parseFloat(st.weight) || 0;
          const reps = parseInt(st.reps, 10) || 0;
          if (reps > 0 && weight >= 0) {
            payload.push({
              id: st.id,
              exerciseId: grp.exerciseId,
              setNumber: idx + 1,
              weight,
              reps,
            });
          }
        });
      }

      await WorkoutLogRepository.updateSets(editingLogId, payload);
      await PRRepository.rebuildAllFromLogs();
      syncBerzerkWidgets().catch(() => {});
      setEditingLogId(null);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);

    await WorkoutLogRepository.delete(target.id);
    await PRRepository.rebuildAllFromLogs();
    await CycleRepository.rewindAfterDeletingLog(target.routineId);

    const remaining = await WorkoutLogRepository.getLogsForDate(dateString);
    if (remaining.length === 0 && navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    setLogs(remaining);
  };

  return (
    <View style={styles.container}>
      <AmbientBackdrop />
      <View style={[styles.topBar, { paddingTop: Math.max(14, insets.top + 8) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.8}>
          <GlassSurface interactive borderRadius={12} style={styles.backBtn}>
            <ArrowLeft size={20} color={Colors.text} />
          </GlassSurface>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{formatFriendlyDate(dateString)}</Text>
          <Text style={styles.subtitle}>{dateString}</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 40 + insets.bottom + (keyboardHeight > 0 ? keyboardHeight + 76 : 0) },
        ]}
      >
        {logs.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>No logged sessions on this date.</Text>
          </Card>
        ) : (
          logs.map((log) => {
            const isEditing = editingLogId === log.id;
            const grouped = groupSetsByExercise(log.sets || [], exerciseNameMap);

            return (
              <View key={log.id} style={{ gap: 12 }}>
                <Card style={styles.summaryCard}>
                  <View style={styles.summaryHeaderRow}>
                    <Text style={styles.workoutName} numberOfLines={1}>
                      {log.name}
                    </Text>
                    <View style={styles.summaryActions}>
                      {!isEditing ? (
                        <>
                          <TouchableOpacity
                            style={styles.iconActionBtn}
                            onPress={() => startEditingLog(log, exerciseNameMap)}
                            activeOpacity={0.75}
                          >
                            <Edit3 size={14} color={Colors.primary} />
                            <Text style={styles.editActionText}>Edit Stats</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.deleteIconBtn}
                            onPress={() => setDeleteTarget(log)}
                            activeOpacity={0.75}
                          >
                            <Trash2 size={15} color={Colors.danger} />
                          </TouchableOpacity>
                        </>
                      ) : (
                        <>
                          <TouchableOpacity
                            style={styles.cancelEditBtn}
                            onPress={() => setEditingLogId(null)}
                            activeOpacity={0.75}
                          >
                            <X size={14} color={Colors.textSecondary} />
                            <Text style={styles.cancelEditText}>Cancel</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.saveStatsBtn}
                            onPress={handleSaveStats}
                            disabled={saving}
                            activeOpacity={0.8}
                          >
                            <Check size={14} color={Colors.buttonText} strokeWidth={2.8} />
                            <Text style={styles.saveStatsText}>
                              {saving ? 'Saving...' : 'Save Stats'}
                            </Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  </View>

                  <View style={styles.statsRow}>
                    <View style={styles.statPill}>
                      <Clock size={14} color={Colors.primary} />
                      <Text style={styles.statText}>{log.durationMinutes} min</Text>
                    </View>
                    <View style={styles.statPill}>
                      <Zap size={14} color={Colors.primary} />
                      <Text style={styles.statText}>{Math.round(log.totalVolume)} kg</Text>
                    </View>
                    <View style={styles.statPill}>
                      <Dumbbell size={14} color={Colors.primary} />
                      <Text style={styles.statText}>{log.totalSets} sets</Text>
                    </View>
                    {log.prCount > 0 ? (
                      <View style={[styles.statPill, { backgroundColor: Colors.goldGlow }]}>
                        <Award size={14} color={Colors.gold} />
                        <Text style={[styles.statText, { color: Colors.gold }]}>{log.prCount} PR</Text>
                      </View>
                    ) : null}
                  </View>
                </Card>

                {isEditing
                  ? draftGroups.map((g, gIdx) => (
                      <Card key={`${g.exerciseId}_${gIdx}`} style={styles.exCard}>
                        <Text style={styles.exName}>{g.exerciseName}</Text>
                        <View style={styles.editColHeaders}>
                          <Text style={[styles.editColLabel, { width: 46 }]}>SET</Text>
                          <Text style={[styles.editColLabel, { flex: 1, textAlign: 'center' }]}>KG</Text>
                          <Text style={[styles.editColLabel, { flex: 1, textAlign: 'center' }]}>REPS</Text>
                          <View style={{ width: 28 }} />
                        </View>
                        <View style={styles.setsList}>
                          {g.sets.map((s, sIdx) => (
                            <View key={`${s.id || 'new'}_${sIdx}`} style={styles.editSetRow}>
                              <Text style={styles.setNum}>Set {sIdx + 1}</Text>
                              <TextInput
                                style={styles.statInput}
                                keyboardType="decimal-pad"
                                value={s.weight}
                                placeholder="0"
                                placeholderTextColor={Colors.textMuted}
                                onChangeText={(v) => handleUpdateDraft(gIdx, sIdx, 'weight', v)}
                              />
                              <TextInput
                                style={styles.statInput}
                                keyboardType="number-pad"
                                value={s.reps}
                                placeholder="0"
                                placeholderTextColor={Colors.textMuted}
                                onChangeText={(v) => handleUpdateDraft(gIdx, sIdx, 'reps', v)}
                              />
                              <TouchableOpacity
                                style={[
                                  styles.removeDraftBtn,
                                  g.sets.length <= 1 && { opacity: 0.28 },
                                ]}
                                disabled={g.sets.length <= 1}
                                onPress={() => handleRemoveDraftSet(gIdx, sIdx)}
                              >
                                <Trash2 size={14} color={Colors.danger} />
                              </TouchableOpacity>
                            </View>
                          ))}
                        </View>
                        <TouchableOpacity
                          style={styles.addDraftSetBtn}
                          onPress={() => handleAddDraftSet(gIdx)}
                          activeOpacity={0.75}
                        >
                          <Plus size={14} color={Colors.primary} />
                          <Text style={styles.addDraftSetText}>Add Set</Text>
                        </TouchableOpacity>
                      </Card>
                    ))
                  : grouped.map((g, idx) => (
                      <Card key={`${g.exerciseId}_${idx}`} style={styles.exCard}>
                        <TouchableOpacity
                          onPress={() =>
                            navigation.navigate('ExerciseDetail', { exerciseId: g.exerciseId })
                          }
                        >
                          <Text style={styles.exName}>{g.exerciseName}</Text>
                        </TouchableOpacity>
                        <View style={styles.setsList}>
                          {g.sets.map((s, sIdx) => (
                            <View key={s.id} style={styles.setRow}>
                              <Text style={styles.setNum}>Set {sIdx + 1}</Text>
                              <Text style={styles.setVal}>
                                {s.weight} kg × {s.reps} reps
                              </Text>
                              {s.isPr ? <Award size={14} color={Colors.gold} /> : null}
                            </View>
                          ))}
                        </View>
                      </Card>
                    ))}
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={deleteTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete Workout?</Text>
            <Text style={styles.modalBody}>
              This removes {deleteTarget?.name || 'this workout'}, updates total volume, and
              recalculates your PRs.
            </Text>
            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                variant="secondary"
                size="md"
                onPress={() => setDeleteTarget(null)}
                style={{ flex: 1 }}
              />
              <Button
                title="Delete"
                variant="danger"
                size="md"
                onPress={handleConfirmDelete}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      <KeyboardDoneBar label="Set stats" />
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
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: 'transparent',
  },
  backBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  emptyCard: {
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  summaryCard: {
    padding: 16,
    gap: 12,
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  workoutName: {
    fontSize: 20,
    fontWeight: '900',
    color: Colors.text,
    flex: 1,
  },
  summaryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  editActionText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
  },
  deleteIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 69, 58, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 69, 58, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  cancelEditText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  saveStatsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: Colors.primary,
  },
  saveStatsText: {
    fontSize: 12,
    fontWeight: '900',
    color: Colors.buttonText,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.cardElevated,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  statText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  exCard: {
    padding: 14,
    gap: 10,
  },
  exName: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.primary,
  },
  editColHeaders: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 6,
  },
  editColLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.6,
  },
  setsList: {
    gap: 6,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.cardElevated,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  editSetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.cardElevated,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  setNum: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    width: 46,
  },
  setVal: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
  },
  statInput: {
    flex: 1,
    height: 36,
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: 8,
    color: Colors.text,
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  removeDraftBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addDraftSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: Colors.primarySoft,
  },
  addDraftSetText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
  },
  modalBody: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
