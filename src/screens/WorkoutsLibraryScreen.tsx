import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import {
  Plus,
  Play,
  Edit3,
  Trash2,
  Upload,
  FileCode2,
  ChevronRight,
  X,
} from 'lucide-react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { CatalogScreen } from './CatalogScreen';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { PlanRepository } from '../database/repositories/planRepository';
import { CycleRepository } from '../database/repositories/cycleRepository';
import { formatRestShort } from '../utils/restRules';
import { getGroupName, getGroupStyle } from '../utils/workoutGroups';
import { PlanMeta, Routine } from '../types';

export const WorkoutsLibraryScreen: React.FC = () => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<'routines' | 'exercises'>('routines');
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [activePlan, setActivePlan] = useState<PlanMeta | null>(null);
  const [cycle, setCycle] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Routine | null>(null);

  const loadData = async () => {
    const [ordered, plan, cyc] = await Promise.all([
      CycleRepository.getOrderedCycleRoutines(),
      PlanRepository.getActivePlan(),
      CycleRepository.getCycle(),
    ]);
    setRoutines(ordered);
    setActivePlan(plan);
    setCycle(cyc);
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await RoutineRepository.delete(deleteTarget.id);
    setDeleteTarget(null);
    loadData();
  };

  const renderPlanWindow = (plan: PlanMeta) => {
    const parts: string[] = [];
    if (plan.startDate && plan.endDate) parts.push(`${plan.startDate} → ${plan.endDate}`);
    else if (plan.startDate) parts.push(`Started ${plan.startDate}`);
    if (plan.durationWeeks) parts.push(`${plan.durationWeeks} weeks`);
    if (parts.length === 0) return 'Indefinite rotation';
    return parts.join(' · ');
  };

  return (
    <View style={styles.container}>
      <AmbientBackdrop />
      <Header
        title="Workouts"
        subtitle="Active plan, routines & exercise catalog"
        rightAction={
          activeTab === 'routines'
            ? {
                icon: <Plus size={20} color={Colors.primary} />,
                onPress: () => navigation.navigate('RoutineEditor'),
              }
            : undefined
        }
      />

      {/* Segmented Switch */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'routines' && styles.tabBtnActive]}
          onPress={() => setActiveTab('routines')}
        >
          <Text style={[styles.tabText, activeTab === 'routines' && styles.tabTextActive]}>
            ROUTINES ({routines.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'exercises' && styles.tabBtnActive]}
          onPress={() => setActiveTab('exercises')}
        >
          <Text style={[styles.tabText, activeTab === 'exercises' && styles.tabTextActive]}>
            EXERCISE LIBRARY
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'exercises' ? (
        <View style={{ flex: 1 }}>
          <CatalogScreen embedded />
        </View>
      ) : (
        <ScrollView
          style={styles.listWrapper}
          contentContainerStyle={[styles.listContent, { paddingBottom: 100 + insets.bottom }]}
        >
          {/* Compact Active Plan Strip (tapping opens visual Plan & Cycle Editor) */}
          {activePlan ? (
            <TouchableOpacity
              style={styles.planStrip}
              onPress={() => navigation.navigate('PlanEditor')}
              activeOpacity={0.8}
            >
              <View style={styles.planStripIcon}>
                <FileCode2 size={15} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.planStripName} numberOfLines={1}>
                  {activePlan.name}
                </Text>
                <Text style={styles.planStripMeta} numberOfLines={1}>
                  {renderPlanWindow(activePlan)} · {cycle.length} cycle slots
                </Text>
              </View>
              <Text style={styles.planStripEditTag}>EDIT</Text>
              <ChevronRight size={16} color={Colors.textMuted} />
            </TouchableOpacity>
          ) : routines.length > 0 ? (
            <TouchableOpacity
              style={styles.planStrip}
              onPress={() => navigation.navigate('PlanEditor')}
              activeOpacity={0.8}
            >
              <View style={styles.planStripIcon}>
                <FileCode2 size={15} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.planStripName} numberOfLines={1}>
                  Organize Cycle / Schedule
                </Text>
                <Text style={styles.planStripMeta} numberOfLines={1}>
                  Pin weekdays or arrange your {routines.length} routine rotation
                </Text>
              </View>
              <Text style={styles.planStripEditTag}>EDIT</Text>
              <ChevronRight size={16} color={Colors.textMuted} />
            </TouchableOpacity>
          ) : (
            <Card style={styles.planCard}>
              <View style={styles.planHeaderRow}>
                <View style={styles.planIconBox}>
                  <FileCode2 size={20} color={Colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.planLabel}>GET STARTED</Text>
                  <Text style={styles.planName}>No plan imported yet</Text>
                  <Text style={styles.planMeta}>
                    Import a .plan.json file to configure your weekly rotation
                  </Text>
                </View>
              </View>

              <Button
                title="Import Plan"
                variant="primary"
                size="sm"
                icon={<Upload size={14} color={Colors.buttonText} />}
                onPress={() => navigation.navigate('PlanImport')}
              />
            </Card>
          )}

          <TouchableOpacity
            style={styles.createCard}
            onPress={() => navigation.navigate('RoutineEditor')}
            activeOpacity={0.8}
          >
            <View style={styles.createIconWrapper}>
              <Plus size={18} color={Colors.primary} />
            </View>
            <View>
              <Text style={styles.createTitle}>Create New Routine</Text>
              <Text style={styles.createSub}>Add a workout day, exercises, reps & rest times</Text>
            </View>
          </TouchableOpacity>

          {routines.map((routine) => {
            const group = getGroupName(routine.name);
            const grpStyle = getGroupStyle(group, Colors, undefined, routine.iconKey);
            const GroupIcon = grpStyle.icon;
            const accentColor = routine.colorHex || grpStyle.color;
            return (
              <Card key={routine.id} style={styles.routineCard}>
                <View style={styles.routineHeader}>
                  <View style={styles.routineTitleRow}>
                    <View
                      style={[
                        styles.routineIconWrap,
                        { borderColor: accentColor },
                      ]}
                    >
                      <GroupIcon size={17} color={accentColor} strokeWidth={2} />
                    </View>
                    <Text style={styles.routineName}>{routine.name}</Text>
                  </View>
                  <Badge label={group} variant="secondary" size="sm" />
                </View>

                {routine.description ? (
                  <Text style={styles.routineDescription}>{routine.description}</Text>
                ) : null}

                <View style={styles.exerciseList}>
                  {(routine.exercises || []).map((re, idx) => (
                    <View key={idx} style={styles.exerciseRow}>
                      <Text style={styles.exerciseBullet}>•</Text>
                      <Text style={styles.exerciseNameText} numberOfLines={1}>
                        {re.exercise?.name || re.exerciseId}
                      </Text>
                      <Text style={styles.exerciseSetsText}>
                        {re.targetSets}×{re.targetRepsMin}-{re.targetRepsMax} · {formatRestShort(re.restSeconds)}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={styles.actionIconBtn}
                    onPress={() => navigation.navigate('RoutineEditor', { routineId: routine.id })}
                  >
                    <Edit3 size={15} color={Colors.textSecondary} />
                    <Text style={styles.actionBtnText}>Edit</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionIconBtn}
                    onPress={() => setDeleteTarget(routine)}
                  >
                    <Trash2 size={15} color={Colors.danger} />
                    <Text style={[styles.actionBtnText, { color: Colors.danger }]}>Delete</Text>
                  </TouchableOpacity>

                  <View style={{ flex: 1 }} />

                  <Button
                    title="START"
                    size="sm"
                    icon={<Play size={13} color={Colors.buttonText} fill={Colors.buttonText} />}
                    onPress={() => navigation.navigate('ActiveWorkout', { routineId: routine.id })}
                  />
                </View>
              </Card>
            );
          })}
        </ScrollView>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        visible={deleteTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Delete Routine?</Text>
              <TouchableOpacity onPress={() => setDeleteTarget(null)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              Remove "{deleteTarget?.name}" from your active routines? Past workout history will still be preserved.
            </Text>
            <View style={styles.modalBtns}>
              <Button
                title="Cancel"
                variant="secondary"
                size="sm"
                onPress={() => setDeleteTarget(null)}
                style={{ flex: 1 }}
              />
              <Button
                title="Delete"
                variant="danger"
                size="sm"
                onPress={handleConfirmDelete}
                style={{ flex: 1 }}
              />
            </View>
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
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginTop: 12,
    marginBottom: 14,
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 4,
    backgroundColor: Colors.card,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  tabBtnActive: {
    backgroundColor: Colors.buttonBg,
    borderColor: Colors.buttonBg,
  },
  tabText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    color: Colors.textSecondary,
    letterSpacing: 1.0,
  },
  tabTextActive: {
    color: Colors.buttonText,
  },
  listWrapper: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 110,
    gap: 14,
  },
  planCard: {
    padding: 16,
    gap: 12,
  },
  planStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.card,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  planStripIcon: {
    width: 30,
    height: 30,
    borderRadius: 4,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planStripName: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
  },
  planStripMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  planStripEditTag: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    color: Colors.primary,
    letterSpacing: 0.7,
  },
  planHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  planIconBox: {
    width: 42,
    height: 42,
    borderRadius: 4,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0.8,
  },
  planName: {
    fontSize: 16,
    fontWeight: '900',
    color: Colors.text,
  },
  planMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  planActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  exportStatus: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
    textAlign: 'center',
  },
  createCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.cardElevated,
    borderRadius: 6,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
    borderStyle: 'dashed',
  },
  createIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 4,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
  },
  createSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  routineCard: {
    padding: 16,
  },
  routineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  routineTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  routineIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 5,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routineName: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    flex: 1,
  },
  routineDescription: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 10,
  },
  exerciseList: {
    backgroundColor: Colors.cardElevated,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    gap: 6,
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  exerciseBullet: {
    color: Colors.primary,
    fontSize: 14,
  },
  exerciseNameText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  exerciseSetsText: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: Colors.cardElevated,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.card,
    borderRadius: 6,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: Colors.text,
  },
  modalSub: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  modalBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
