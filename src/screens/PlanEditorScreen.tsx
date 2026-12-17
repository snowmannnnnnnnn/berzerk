import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Modal,
  Platform,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Save,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Edit3,
  Layers,
  Calendar,
  Repeat,
  X,
  Check,
  Sparkles,
} from 'lucide-react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { KeyboardDoneBar, useKeyboardHeight } from '../components/KeyboardDoneBar';
import { PlanRepository } from '../database/repositories/planRepository';
import { RoutineRepository } from '../database/repositories/routineRepository';
import { CycleRepository, SETTINGS_KEYS } from '../database/repositories/cycleRepository';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import { getGroupName, getGroupStyle } from '../utils/workoutGroups';
import { hasWeeklySchedule } from '../utils/scheduleProjection';
import { WeekdayKey, WeeklySchedule } from '../plan/planTypes';
import { DeloadWindow, PlanMeta, Routine } from '../types';

const WEEKDAYS: { key: WeekdayKey; label: string }[] = [
  { key: 'mon', label: 'MON' },
  { key: 'tue', label: 'TUE' },
  { key: 'wed', label: 'WED' },
  { key: 'thu', label: 'THU' },
  { key: 'fri', label: 'FRI' },
  { key: 'sat', label: 'SAT' },
  { key: 'sun', label: 'SUN' },
];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateString(val: string): boolean {
  if (!DATE_RE.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

type SlotPickerTarget =
  | { kind: 'weekday'; day: WeekdayKey }
  | { kind: 'cycle-append' }
  | null;

export const PlanEditorScreen: React.FC = () => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();

  const [activePlan, setActivePlan] = useState<PlanMeta | null>(null);
  const [allPlans, setAllPlans] = useState<PlanMeta[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);

  const [planName, setPlanName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [durationWeeks, setDurationWeeks] = useState('');
  const [planNotes, setPlanNotes] = useState('');

  const [scheduleMode, setScheduleMode] = useState<'weekly' | 'cycle'>('cycle');
  const [weeklySchedule, setWeeklySchedule] = useState<WeeklySchedule>({
    mon: null,
    tue: null,
    wed: null,
    thu: null,
    fri: null,
    sat: null,
    sun: null,
  });
  const [cycleSlots, setCycleSlots] = useState<string[]>([]);
  const [deloads, setDeloads] = useState<DeloadWindow[]>([]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Switch / Create New Plan Modal
  const [switcherVisible, setSwitcherVisible] = useState(false);
  const [newPlanTitle, setNewPlanTitle] = useState('');

  // Routine / Rest Slot Picker Modal
  const [pickerTarget, setPickerTarget] = useState<SlotPickerTarget>(null);

  // Collapsible Add Deload Form
  const [deloadFormOpen, setDeloadFormOpen] = useState(false);
  const [dlFrom, setDlFrom] = useState('');
  const [dlTo, setDlTo] = useState('');
  const [dlSetsPct, setDlSetsPct] = useState('50');
  const [dlWeightPct, setDlWeightPct] = useState('90');
  const [dlNote, setDlNote] = useState('');

  const loadData = useCallback(async () => {
    const [plan, plans, activeRoutines, cyc, ws, dls] = await Promise.all([
      PlanRepository.getActivePlan(),
      PlanRepository.getAll(),
      RoutineRepository.getAll(false),
      CycleRepository.getCycle(),
      CycleRepository.getWeeklySchedule(),
      CycleRepository.getDeloads(),
    ]);

    setActivePlan(plan);
    setAllPlans(plans);
    setRoutines(activeRoutines);

    setPlanName(plan?.name || 'Custom Plan');
    setStartDate(plan?.startDate || '');
    setDurationWeeks(plan?.durationWeeks ? String(plan.durationWeeks) : '');
    setPlanNotes(plan?.notes || '');

    const weeklyActive = hasWeeklySchedule(ws);
    setScheduleMode(weeklyActive ? 'weekly' : 'cycle');
    setWeeklySchedule({
      mon: ws?.mon ?? null,
      tue: ws?.tue ?? null,
      wed: ws?.wed ?? null,
      thu: ws?.thu ?? null,
      fri: ws?.fri ?? null,
      sat: ws?.sat ?? null,
      sun: ws?.sun ?? null,
    });
    setCycleSlots(cyc.length > 0 ? cyc : activeRoutines.map((r) => r.id));
    setDeloads(dls);
    setErrorMsg(null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData().catch(() => {});
    }, [loadData])
  );

  const routineMap = new Map(routines.map((r) => [r.id, r]));

  const getRoutineVisual = (slotId: string | null | undefined) => {
    if (!slotId || slotId === 'rest') {
      return { name: 'Rest Day', color: Colors.textMuted, isRest: true };
    }
    const r = routineMap.get(slotId);
    if (!r) {
      return { name: slotId, color: Colors.textSecondary, isRest: false };
    }
    const grp = getGroupStyle(getGroupName(r.name), Colors);
    return { name: r.name, color: r.colorHex || grp.color, isRest: false };
  };

  const handleMoveCycleSlot = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= cycleSlots.length) return;
    setCycleSlots((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleRemoveCycleSlot = (idx: number) => {
    setCycleSlots((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePickSlotValue = (value: string | null) => {
    if (!pickerTarget) return;
    if (pickerTarget.kind === 'weekday') {
      const dayKey = pickerTarget.day;
      setWeeklySchedule((prev) => ({
        ...prev,
        [dayKey]: value === 'rest' ? null : value,
      }));
    } else if (pickerTarget.kind === 'cycle-append' && value) {
      setCycleSlots((prev) => [...prev, value]);
    }
    setPickerTarget(null);
  };

  const handleAddDeloadWindow = () => {
    setErrorMsg(null);
    const from = dlFrom.trim();
    const to = dlTo.trim();
    if (!isValidDateString(from) || !isValidDateString(to)) {
      setErrorMsg('Deload dates must use YYYY-MM-DD format.');
      return;
    }
    if (to < from) {
      setErrorMsg('Deload "To" date must be on or after "From" date.');
      return;
    }
    const setsMult = Math.min(1, Math.max(0.1, (parseFloat(dlSetsPct) || 50) / 100));
    const weightMult = Math.min(1, Math.max(0.1, (parseFloat(dlWeightPct) || 90) / 100));

    setDeloads((prev) => [
      ...prev,
      {
        from,
        to,
        setsMultiplier: Math.round(setsMult * 100) / 100,
        weightMultiplier: Math.round(weightMult * 100) / 100,
        ...(dlNote.trim() ? { note: dlNote.trim() } : {}),
      },
    ]);
    setDlFrom('');
    setDlTo('');
    setDlSetsPct('50');
    setDlWeightPct('90');
    setDlNote('');
    setDeloadFormOpen(false);
  };

  const handleSwitchPlan = async (planId: string) => {
    setSwitcherVisible(false);
    await PlanRepository.switchActivePlan(planId);
    await loadData();
  };

  const handleCreateBlankPlan = async () => {
    const clean = newPlanTitle.trim() || 'Custom Plan';
    setSwitcherVisible(false);
    setNewPlanTitle('');
    await PlanRepository.createBlankPlan(clean);
    await loadData();
  };

  const handleSave = async () => {
    if (saving) return;
    setErrorMsg(null);

    const cleanName = planName.trim();
    if (!cleanName) {
      setErrorMsg('Enter a plan name before saving.');
      return;
    }

    const cleanStart = startDate.trim();
    if (cleanStart && !isValidDateString(cleanStart)) {
      setErrorMsg('Start date must be YYYY-MM-DD (e.g. 2026-12-21).');
      return;
    }

    const cleanDurRaw = durationWeeks.trim();
    let parsedWeeks: number | undefined;
    if (cleanDurRaw) {
      const n = parseInt(cleanDurRaw, 10);
      if (!Number.isInteger(n) || n < 1) {
        setErrorMsg('Duration weeks must be an integer >= 1.');
        return;
      }
      parsedWeeks = n;
    }

    let finalCycle: string[];
    let finalWeekly: WeeklySchedule | null = null;

    if (scheduleMode === 'weekly') {
      const normalized: WeeklySchedule = {};
      const derivedSlots: string[] = [];
      let hasRest = false;

      for (const wd of WEEKDAYS) {
        const val = weeklySchedule[wd.key] ?? null;
        if (val && val !== 'rest' && routineMap.has(val)) {
          normalized[wd.key] = val;
          if (!derivedSlots.includes(val)) derivedSlots.push(val);
        } else {
          normalized[wd.key] = null;
          hasRest = true;
        }
      }

      if (derivedSlots.length === 0) {
        if (routines.length > 0) {
          setErrorMsg('Assign at least one workout day in your Mon–Sun schedule.');
          return;
        }
        finalWeekly = null;
        finalCycle = [];
      } else {
        finalWeekly = normalized;
        finalCycle = hasRest ? [...derivedSlots, 'rest'] : derivedSlots;
      }
    } else {
      const validCycle = cycleSlots.filter((s) => s === 'rest' || routineMap.has(s));
      if (routines.length > 0 && !validCycle.some((s) => s !== 'rest')) {
        setErrorMsg('Add at least one workout day to your cycle before saving.');
        return;
      }
      finalCycle = validCycle;
    }

    setSaving(true);
    try {
      let targetPlanId: string;
      if (activePlan) {
        const updatedMeta: PlanMeta = {
          ...activePlan,
          name: cleanName,
          startDate: cleanStart || undefined,
          durationWeeks: parsedWeeks,
          notes: planNotes.trim() || undefined,
        };
        await PlanRepository.updateMeta(updatedMeta);
        targetPlanId = updatedMeta.id;
      } else {
        const createdMeta: PlanMeta = {
          id: `custom-${Date.now()}`,
          name: cleanName,
          startDate: cleanStart || undefined,
          durationWeeks: parsedWeeks,
          notes: planNotes.trim() || undefined,
          isActive: true,
          importedAt: new Date().toISOString(),
        };
        await PlanRepository.upsertAndActivate(createdMeta);
        await SettingsRepository.set(SETTINGS_KEYS.ACTIVE_PLAN_ID, createdMeta.id);
        targetPlanId = createdMeta.id;
      }

      await CycleRepository.savePlanSchedule({
        planId: targetPlanId,
        cycle: finalCycle,
        weeklySchedule: finalWeekly,
        deloads,
      });

      navigation.goBack();
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <AmbientBackdrop />
      <View style={[styles.topBar, { paddingTop: Math.max(14, insets.top + 8) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <ArrowLeft size={20} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>EDIT PLAN</Text>
        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={saving}
        >
          <Save size={15} color={Colors.buttonText} />
          <Text style={styles.saveBtnText}>{saving ? 'SAVING' : 'SAVE'}</Text>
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
        style={styles.scroll}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom:
              Math.max(40, insets.bottom + 24) + (keyboardHeight > 0 ? keyboardHeight + 76 : 0),
          },
        ]}
      >
        {/* Active Plan Switcher Banner */}
        <Card style={styles.switcherCard}>
          <View style={styles.switcherRow}>
            <View style={styles.switcherIcon}>
              <Layers size={16} color={Colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.switcherLabel}>ACTIVE PLAN</Text>
              <Text style={styles.switcherTitle} numberOfLines={1}>
                {activePlan ? activePlan.name : 'Custom Unsaved Rotation'}
              </Text>
            </View>
            <Button
              title="Switch / New"
              size="sm"
              variant="secondary"
              onPress={() => setSwitcherVisible(true)}
            />
          </View>
        </Card>

        {/* Plan Details */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>PLAN DETAILS</Text>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>PLAN NAME</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Snowman PPL Block"
              placeholderTextColor={Colors.textMuted}
              value={planName}
              onChangeText={setPlanName}
            />
          </View>

          <View style={styles.twoColRow}>
            <View style={[styles.fieldGroup, { flex: 1.3 }]}>
              <Text style={styles.fieldLabel}>START DATE (OPTIONAL)</Text>
              <TextInput
                style={styles.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={Colors.textMuted}
                value={startDate}
                onChangeText={setStartDate}
                autoCapitalize="none"
              />
            </View>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>WEEKS</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 8"
                placeholderTextColor={Colors.textMuted}
                keyboardType="number-pad"
                value={durationWeeks}
                onChangeText={setDurationWeeks}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>PROGRAM NOTES (OPTIONAL)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Block goals, progression focus, recovery cues..."
              placeholderTextColor={Colors.textMuted}
              multiline
              value={planNotes}
              onChangeText={setPlanNotes}
            />
          </View>
        </Card>

        {/* Schedule Mode & Cycle / Weekday Editor */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>SCHEDULE MODE</Text>
          <View style={styles.modeToggleRow}>
            <TouchableOpacity
              style={[styles.modeBtn, scheduleMode === 'weekly' && styles.modeBtnActive]}
              onPress={() => setScheduleMode('weekly')}
              activeOpacity={0.8}
            >
              <Calendar
                size={14}
                color={scheduleMode === 'weekly' ? Colors.buttonText : Colors.textSecondary}
              />
              <Text style={[styles.modeText, scheduleMode === 'weekly' && styles.modeTextActive]}>
                WEEKDAY-PINNED
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, scheduleMode === 'cycle' && styles.modeBtnActive]}
              onPress={() => setScheduleMode('cycle')}
              activeOpacity={0.8}
            >
              <Repeat
                size={14}
                color={scheduleMode === 'cycle' ? Colors.buttonText : Colors.textSecondary}
              />
              <Text style={[styles.modeText, scheduleMode === 'cycle' && styles.modeTextActive]}>
                ROLLING CYCLE
              </Text>
            </TouchableOpacity>
          </View>

          {scheduleMode === 'weekly' ? (
            <View style={styles.slotList}>
              <Text style={styles.modeHint}>
                Pin each day of the week to a workout or Rest Day.
              </Text>
              {WEEKDAYS.map((wd) => {
                const slot = weeklySchedule[wd.key] ?? null;
                const vis = getRoutineVisual(slot);
                return (
                  <TouchableOpacity
                    key={wd.key}
                    style={styles.weekdayRow}
                    onPress={() => setPickerTarget({ kind: 'weekday', day: wd.key })}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.weekdayCode}>{wd.label}</Text>
                    <View style={[styles.slotDot, { backgroundColor: vis.color }]} />
                    <Text
                      style={[styles.slotName, vis.isRest && styles.slotNameRest]}
                      numberOfLines={1}
                    >
                      {vis.name}
                    </Text>
                    <Text style={styles.changeHint}>Change</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <View style={styles.slotList}>
              <Text style={styles.modeHint}>
                Repeats in order after each completed workout (auto-advances past Rest days).
              </Text>
              {cycleSlots.length === 0 ? (
                <Text style={styles.emptyText}>No cycle slots yet. Add workout days or rest below.</Text>
              ) : (
                cycleSlots.map((slot, idx) => {
                  const vis = getRoutineVisual(slot);
                  return (
                    <View key={`${slot}_${idx}`} style={styles.cycleSlotRow}>
                      <View style={styles.slotIndexBadge}>
                        <Text style={styles.slotIndexText}>{idx + 1}</Text>
                      </View>
                      <View style={[styles.slotDot, { backgroundColor: vis.color }]} />
                      <Text
                        style={[styles.slotName, vis.isRest && styles.slotNameRest]}
                        numberOfLines={1}
                      >
                        {vis.name}
                      </Text>
                      <TouchableOpacity
                        style={[styles.miniToolBtn, idx === 0 && styles.miniToolDisabled]}
                        disabled={idx === 0}
                        onPress={() => handleMoveCycleSlot(idx, -1)}
                      >
                        <ChevronUp
                          size={14}
                          color={idx === 0 ? Colors.textDisabled : Colors.textSecondary}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.miniToolBtn,
                          idx === cycleSlots.length - 1 && styles.miniToolDisabled,
                        ]}
                        disabled={idx === cycleSlots.length - 1}
                        onPress={() => handleMoveCycleSlot(idx, 1)}
                      >
                        <ChevronDown
                          size={14}
                          color={
                            idx === cycleSlots.length - 1
                              ? Colors.textDisabled
                              : Colors.textSecondary
                          }
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.miniToolBtn}
                        onPress={() => handleRemoveCycleSlot(idx)}
                      >
                        <Trash2 size={14} color={Colors.danger} />
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}

              <View style={styles.cycleActionRow}>
                <Button
                  title="Add Day"
                  size="sm"
                  variant="secondary"
                  icon={<Plus size={13} color={Colors.text} />}
                  onPress={() => setPickerTarget({ kind: 'cycle-append' })}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Add Rest"
                  size="sm"
                  variant="secondary"
                  icon={<Plus size={13} color={Colors.text} />}
                  onPress={() => setCycleSlots((prev) => [...prev, 'rest'])}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          )}
        </Card>

        {/* Workout Days List */}
        <Card style={styles.card}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>WORKOUT DAYS ({routines.length})</Text>
            <Button
              title="New Day"
              size="sm"
              variant="primary"
              icon={<Plus size={13} color={Colors.buttonText} />}
              onPress={() => navigation.navigate('RoutineEditor', { planId: activePlan?.id })}
            />
          </View>

          {routines.length === 0 ? (
            <Text style={styles.emptyText}>
              No active workout days in this plan yet. Tap New Day to build your first routine.
            </Text>
          ) : (
            <View style={styles.slotList}>
              {routines.map((r) => {
                const grp = getGroupStyle(getGroupName(r.name), Colors);
                const exCount = r.exercises?.length || 0;
                return (
                  <View key={r.id} style={styles.dayRow}>
                    <View style={[styles.slotDot, { backgroundColor: r.colorHex || grp.color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dayName} numberOfLines={1}>
                        {r.name}
                      </Text>
                      <Text style={styles.dayMeta}>
                        {exCount} exercise{exCount === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.editDayBtn}
                      onPress={() => navigation.navigate('RoutineEditor', { routineId: r.id })}
                    >
                      <Edit3 size={14} color={Colors.primary} />
                      <Text style={styles.editDayText}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}
        </Card>

        {/* Deload Windows */}
        <Card style={styles.card}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>DELOAD WINDOWS ({deloads.length})</Text>
            <TouchableOpacity
              style={styles.addInlineBtn}
              onPress={() => setDeloadFormOpen((v) => !v)}
            >
              <Plus size={13} color={Colors.primary} />
              <Text style={styles.addInlineText}>
                {deloadFormOpen ? 'Cancel' : 'Add Deload'}
              </Text>
            </TouchableOpacity>
          </View>

          {deloads.length === 0 && !deloadFormOpen ? (
            <Text style={styles.emptyText}>No scheduled deload windows.</Text>
          ) : null}

          {deloads.map((dl, idx) => (
            <View key={`${dl.from}_${dl.to}_${idx}`} style={styles.deloadRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.deloadDates}>
                  {dl.from} → {dl.to}
                </Text>
                <Text style={styles.deloadMeta}>
                  {Math.round(dl.setsMultiplier * 100)}% sets ·{' '}
                  {Math.round(dl.weightMultiplier * 100)}% weight
                  {dl.note ? ` · ${dl.note}` : ''}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.miniToolBtn}
                onPress={() => setDeloads((prev) => prev.filter((_, i) => i !== idx))}
              >
                <Trash2 size={14} color={Colors.danger} />
              </TouchableOpacity>
            </View>
          ))}

          {deloadFormOpen ? (
            <View style={styles.deloadForm}>
              <View style={styles.twoColRow}>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>FROM</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={Colors.textMuted}
                    value={dlFrom}
                    onChangeText={setDlFrom}
                  />
                </View>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>TO</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={Colors.textMuted}
                    value={dlTo}
                    onChangeText={setDlTo}
                  />
                </View>
              </View>
              <View style={styles.twoColRow}>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>SETS %</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="number-pad"
                    value={dlSetsPct}
                    onChangeText={setDlSetsPct}
                  />
                </View>
                <View style={[styles.fieldGroup, { flex: 1 }]}>
                  <Text style={styles.fieldLabel}>WEIGHT %</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="number-pad"
                    value={dlWeightPct}
                    onChangeText={setDlWeightPct}
                  />
                </View>
              </View>
              <TextInput
                style={styles.input}
                placeholder="Note (optional, e.g. Recovery week)"
                placeholderTextColor={Colors.textMuted}
                value={dlNote}
                onChangeText={setDlNote}
              />
              <Button title="Add Deload Window" size="sm" variant="primary" onPress={handleAddDeloadWindow} />
            </View>
          ) : null}
        </Card>
      </ScrollView>

      {/* Slot Picker Modal */}
      <Modal
        visible={pickerTarget !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {pickerTarget?.kind === 'weekday'
                  ? `SELECT ${pickerTarget.day.toUpperCase()} WORKOUT`
                  : 'ADD CYCLE SLOT'}
              </Text>
              <TouchableOpacity onPress={() => setPickerTarget(null)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalList}>
              {routines.map((r) => {
                const grp = getGroupStyle(getGroupName(r.name), Colors);
                return (
                  <TouchableOpacity
                    key={r.id}
                    style={styles.pickerOption}
                    onPress={() => handlePickSlotValue(r.id)}
                  >
                    <View style={[styles.slotDot, { backgroundColor: r.colorHex || grp.color }]} />
                    <Text style={styles.pickerOptionText}>{r.name}</Text>
                    <Plus size={16} color={Colors.primary} />
                  </TouchableOpacity>
                );
              })}

              {pickerTarget?.kind === 'weekday' ? (
                <TouchableOpacity
                  style={styles.pickerOption}
                  onPress={() => handlePickSlotValue('rest')}
                >
                  <View style={[styles.slotDot, { backgroundColor: Colors.textMuted }]} />
                  <Text style={[styles.pickerOptionText, { color: Colors.textSecondary }]}>
                    Rest Day
                  </Text>
                </TouchableOpacity>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Switch / Create New Plan Modal */}
      <Modal
        visible={switcherVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSwitcherVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>SWITCH OR CREATE PLAN</Text>
              <TouchableOpacity onPress={() => setSwitcherVisible(false)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.createPlanBox}>
              <View style={styles.createPlanHeader}>
                <Sparkles size={14} color={Colors.primary} />
                <Text style={styles.fieldLabel}>CREATE NEW BLANK PLAN</Text>
              </View>
              <View style={styles.createPlanRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Plan name (e.g. Upper / Lower)"
                  placeholderTextColor={Colors.textMuted}
                  value={newPlanTitle}
                  onChangeText={setNewPlanTitle}
                />
                <Button title="Create" size="sm" variant="primary" onPress={handleCreateBlankPlan} />
              </View>
            </View>

            <Text style={[styles.fieldLabel, { marginTop: 4 }]}>SAVED PLANS ({allPlans.length})</Text>
            <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={styles.modalList}>
              {allPlans.length === 0 ? (
                <Text style={styles.emptyText}>No saved plans yet.</Text>
              ) : (
                allPlans.map((p) => {
                  const isCurrent = activePlan?.id === p.id;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.pickerOption, isCurrent && styles.pickerOptionActive]}
                      onPress={() => handleSwitchPlan(p.id)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pickerOptionText}>{p.name}</Text>
                        <Text style={styles.dayMeta}>
                          {p.durationWeeks ? `${p.durationWeeks} weeks` : 'Indefinite'}
                          {p.startDate ? ` · Started ${p.startDate}` : ''}
                        </Text>
                      </View>
                      {isCurrent ? (
                        <View style={styles.activeTag}>
                          <Check size={12} color={Colors.buttonText} strokeWidth={3} />
                          <Text style={styles.activeTagText}>ACTIVE</Text>
                        </View>
                      ) : null}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <KeyboardDoneBar label="Plan Editor" />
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
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: Colors.cardBorder,
    },
    backBtn: {
      width: 36,
      height: 36,
      borderRadius: 6,
      backgroundColor: Colors.cardElevated,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    screenTitle: {
      fontFamily: FontFamily.displayBold,
      fontSize: 17,
      color: Colors.text,
      letterSpacing: 1.1,
    },
    saveBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: Colors.primary,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 4,
    },
    saveBtnText: {
      fontFamily: FontFamily.displayBold,
      fontSize: 12,
      color: Colors.buttonText,
      letterSpacing: 0.7,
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
      gap: 8,
    },
    errorText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '700',
      color: Colors.danger,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      padding: 18,
      gap: 14,
    },
    switcherCard: {
      padding: 12,
    },
    switcherRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    switcherIcon: {
      width: 34,
      height: 34,
      borderRadius: 4,
      backgroundColor: Colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    switcherLabel: {
      fontFamily: FontFamily.monoBold,
      fontSize: 9,
      color: Colors.primary,
      letterSpacing: 0.9,
    },
    switcherTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: Colors.text,
      marginTop: 1,
    },
    card: {
      padding: 16,
      gap: 12,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      fontFamily: FontFamily.monoBold,
      fontSize: 11,
      color: Colors.textSecondary,
      letterSpacing: 1.0,
    },
    fieldGroup: {
      gap: 5,
    },
    fieldLabel: {
      fontFamily: FontFamily.monoBold,
      fontSize: 10,
      color: Colors.textSecondary,
      letterSpacing: 0.7,
    },
    twoColRow: {
      flexDirection: 'row',
      gap: 10,
    },
    input: {
      backgroundColor: Colors.inputBg,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: Colors.inputBorder,
      paddingHorizontal: 12,
      paddingVertical: 9,
      color: Colors.text,
      fontSize: 14,
      fontWeight: '600',
    },
    textArea: {
      minHeight: 62,
      textAlignVertical: 'top',
    },
    modeToggleRow: {
      flexDirection: 'row',
      gap: 8,
    },
    modeBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 4,
      backgroundColor: Colors.cardElevated,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
    },
    modeBtnActive: {
      backgroundColor: Colors.buttonBg,
      borderColor: Colors.buttonBg,
    },
    modeText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 11,
      color: Colors.textSecondary,
      letterSpacing: 0.6,
    },
    modeTextActive: {
      color: Colors.buttonText,
    },
    modeHint: {
      fontSize: 12,
      color: Colors.textMuted,
      lineHeight: 17,
    },
    slotList: {
      gap: 8,
    },
    weekdayRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: Colors.cardElevated,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      paddingVertical: 10,
      paddingHorizontal: 12,
    },
    weekdayCode: {
      fontFamily: FontFamily.monoBold,
      fontSize: 11,
      color: Colors.primary,
      width: 34,
    },
    cycleSlotRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: Colors.cardElevated,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      paddingVertical: 8,
      paddingHorizontal: 10,
    },
    slotIndexBadge: {
      width: 22,
      height: 22,
      borderRadius: 4,
      backgroundColor: Colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    slotIndexText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 11,
      color: Colors.primary,
    },
    slotDot: {
      width: 9,
      height: 9,
      borderRadius: 5,
    },
    slotName: {
      flex: 1,
      fontSize: 14,
      fontWeight: '700',
      color: Colors.text,
    },
    slotNameRest: {
      color: Colors.textSecondary,
      fontWeight: '600',
    },
    changeHint: {
      fontSize: 11,
      fontWeight: '700',
      color: Colors.primary,
    },
    miniToolBtn: {
      padding: 6,
      borderRadius: 4,
      backgroundColor: Colors.card,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
    },
    miniToolDisabled: {
      opacity: 0.45,
    },
    cycleActionRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 4,
    },
    emptyText: {
      fontSize: 12,
      color: Colors.textMuted,
      lineHeight: 18,
    },
    dayRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: Colors.cardElevated,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      paddingVertical: 10,
      paddingHorizontal: 12,
    },
    dayName: {
      fontSize: 14,
      fontWeight: '800',
      color: Colors.text,
    },
    dayMeta: {
      fontSize: 11,
      color: Colors.textSecondary,
      marginTop: 1,
    },
    editDayBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: 4,
      backgroundColor: Colors.primarySoft,
      borderWidth: 1,
      borderColor: Colors.primaryBorder,
    },
    editDayText: {
      fontSize: 12,
      fontWeight: '800',
      color: Colors.primary,
    },
    addInlineBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingVertical: 4,
      paddingHorizontal: 8,
    },
    addInlineText: {
      fontSize: 12,
      fontWeight: '800',
      color: Colors.primary,
    },
    deloadRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: Colors.cardElevated,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      padding: 10,
    },
    deloadDates: {
      fontFamily: FontFamily.monoBold,
      fontSize: 12,
      color: Colors.text,
    },
    deloadMeta: {
      fontSize: 11,
      color: Colors.textSecondary,
      marginTop: 2,
    },
    deloadForm: {
      gap: 10,
      paddingTop: 6,
      borderTopWidth: 1,
      borderTopColor: Colors.cardBorder,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.82)',
      justifyContent: 'flex-end',
    },
    modalSheet: {
      backgroundColor: Colors.card,
      borderTopWidth: 1,
      borderTopColor: Colors.borderLight,
      borderTopLeftRadius: 8,
      borderTopRightRadius: 8,
      padding: 20,
      gap: 12,
      maxHeight: '80%',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    modalTitle: {
      fontFamily: FontFamily.displayBold,
      fontSize: 15,
      color: Colors.text,
      letterSpacing: 0.8,
    },
    modalList: {
      gap: 8,
      paddingBottom: 10,
    },
    pickerOption: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: Colors.cardElevated,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      padding: 12,
    },
    pickerOptionActive: {
      borderColor: Colors.primary,
      backgroundColor: Colors.primarySoft,
    },
    pickerOptionText: {
      flex: 1,
      fontSize: 14,
      fontWeight: '700',
      color: Colors.text,
    },
    createPlanBox: {
      backgroundColor: Colors.cardElevated,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      padding: 12,
      gap: 8,
    },
    createPlanHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    createPlanRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    activeTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingVertical: 4,
      paddingHorizontal: 8,
      borderRadius: 4,
      backgroundColor: Colors.primary,
    },
    activeTagText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 10,
      color: Colors.buttonText,
    },
  });
