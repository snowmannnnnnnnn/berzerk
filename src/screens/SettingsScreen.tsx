import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Database,
  Download,
  Edit3,
  FileCode2,
  FileJson,
  History,
  Palette,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react-native';
import { AppearanceMode, FontFamily, PaletteId, THEME_PALETTES, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import {
  DEFAULT_LIVE_ACTIVITY_MODE,
  LIVE_ACTIVITY_MODE_KEY,
  LiveActivityMode,
} from '../widgets/liveActivityTypes';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { BerzerkMark } from '../components/BerzerkMark';
import { PlanRepository } from '../database/repositories/planRepository';
import { CycleRepository } from '../database/repositories/cycleRepository';
import { WorkoutLogRepository } from '../database/repositories/workoutLogRepository';
import { BodyMetricRepository } from '../database/repositories/bodyMetricRepository';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import { downloadOrSharePlanFile, exportActivePlan } from '../plan/exportPlan';
import {
  exportBackupToShareSheet,
  LAST_BACKUP_EXPORTED_AT_KEY,
  listLocalAutoSnapshots,
  readLocalAutoSnapshot,
  restoreBackupPayload,
  validateBackupPayload,
} from '../backup/backupService';
import { BackupSummary, BerzerkBackupV1, LocalSnapshotMeta } from '../backup/backupTypes';
import {
  applyHistoryImport,
  exportHistoryTemplateFile,
  HistoryImportPreview,
  validateAndPreviewHistoryImport,
} from '../backup/historyImport';
import { PlanMeta } from '../types';

const formatTimestamp = (iso: string | null): string => {
  if (!iso) return 'Not exported yet';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

async function readPickedJsonFile(): Promise<{
  canceled: boolean;
  name?: string;
  text?: string;
  byteLength?: number;
}> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return { canceled: true };
  }

  const asset = result.assets[0];
  let text = '';
  if (Platform.OS === 'web' && asset.file) {
    text = await asset.file.text();
  } else if (Platform.OS === 'web') {
    const resp = await fetch(asset.uri);
    text = await resp.text();
  } else {
    const { File } = require('expo-file-system') as typeof import('expo-file-system');
    text = await new File(asset.uri).text();
  }

  return {
    canceled: false,
    name: asset.name,
    text,
    byteLength: asset.size ?? text.length,
  };
}

export const SettingsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const {
    colors: Colors,
    paletteId,
    appearance,
    setPalette,
    setAppearance,
  } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [activePlan, setActivePlan] = useState<PlanMeta | null>(null);
  const [cycleLength, setCycleLength] = useState(0);
  const [workoutsCount, setWorkoutsCount] = useState(0);
  const [setsCount, setSetsCount] = useState(0);
  const [metricsCount, setMetricsCount] = useState(0);
  const [lastExportedAt, setLastExportedAt] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<LocalSnapshotMeta[]>([]);
  const [snapshotsExpanded, setSnapshotsExpanded] = useState(false);
  const [liveActivityMode, setLiveActivityMode] = useState<LiveActivityMode>(
    DEFAULT_LIVE_ACTIVITY_MODE
  );

  const [statusBanner, setStatusBanner] = useState<{ text: string; isError?: boolean } | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  // Restore Backup Confirmation Modal
  const [pendingRestore, setPendingRestore] = useState<{
    sourceLabel: string;
    backup: BerzerkBackupV1;
    summary: BackupSummary;
  } | null>(null);

  // Import Past History Confirmation Modal
  const [pendingHistory, setPendingHistory] = useState<{
    filename: string;
    preview: HistoryImportPreview;
  } | null>(null);

  const loadOverview = useCallback(async () => {
    const [plan, cycle, logs, metrics, exportedAt, snaps, laMode] = await Promise.all([
      PlanRepository.getActivePlan(),
      CycleRepository.getCycle(),
      WorkoutLogRepository.getAll(),
      BodyMetricRepository.getAll(),
      SettingsRepository.get(LAST_BACKUP_EXPORTED_AT_KEY),
      listLocalAutoSnapshots(),
      SettingsRepository.get(LIVE_ACTIVITY_MODE_KEY),
    ]);

    setActivePlan(plan);
    setCycleLength(cycle.length);
    setWorkoutsCount(logs.length);
    setSetsCount(logs.reduce((acc, l) => acc + (l.totalSets || 0), 0));
    setMetricsCount(metrics.length);
    setLastExportedAt(exportedAt);
    setSnapshots(snaps);
    if (laMode === 'whole' || laMode === 'rest' || laMode === 'off') {
      setLiveActivityMode(laMode);
    }
  }, []);

  const handleSelectLiveActivityMode = async (mode: LiveActivityMode) => {
    setLiveActivityMode(mode);
    await SettingsRepository.set(LIVE_ACTIVITY_MODE_KEY, mode);
    try {
      const laMod = require('../widgets/liveActivityManager') as typeof import('../widgets/liveActivityManager');
      laMod.invalidateLiveActivityModeCache(mode);
      if (mode === 'off') {
        laMod.endRestLiveActivity().catch(() => {});
      } else if (mode === 'rest') {
        const { loadActiveWorkoutDraft } = require('../utils/activeWorkoutDraft') as typeof import('../utils/activeWorkoutDraft');
        const draft = await loadActiveWorkoutDraft();
        if (!draft?.activeRest || draft.activeRest.endsAt <= Date.now()) {
          laMod.endRestLiveActivity().catch(() => {});
        }
      }
    } catch {
      // non-fatal
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadOverview().catch(() => {});
    }, [loadOverview])
  );

  // --- Training Plan ---
  const handleExportPlan = async () => {
    setStatusBanner(null);
    setBusy(true);
    try {
      const plan = await exportActivePlan();
      if (!plan) {
        setStatusBanner({ text: 'No active plan or routines to export yet.', isError: true });
        return;
      }
      const res = await downloadOrSharePlanFile(plan);
      setStatusBanner({ text: res.message, isError: !res.ok });
    } catch (err: any) {
      setStatusBanner({ text: err?.message || 'Failed to export plan.', isError: true });
    } finally {
      setBusy(false);
    }
  };

  // --- Past Lift History ---
  const handleDownloadHistoryTemplate = async () => {
    setStatusBanner(null);
    setBusy(true);
    try {
      const res = await exportHistoryTemplateFile();
      setStatusBanner({ text: res.message, isError: !res.ok });
    } catch (err: any) {
      setStatusBanner({ text: err?.message || 'Could not export template.', isError: true });
    } finally {
      setBusy(false);
    }
  };

  const handlePickHistoryFile = async () => {
    setStatusBanner(null);
    try {
      const picked = await readPickedJsonFile();
      if (picked.canceled || !picked.text) return;

      let parsed: unknown;
      try {
        parsed = JSON.parse(picked.text);
      } catch {
        setStatusBanner({ text: 'Selected file is not valid JSON.', isError: true });
        return;
      }

      const res = await validateAndPreviewHistoryImport(parsed, picked.byteLength);
      if (!res.ok) {
        setStatusBanner({ text: res.error, isError: true });
        return;
      }

      setPendingHistory({
        filename: picked.name || 'history.json',
        preview: res.preview,
      });
    } catch (err: any) {
      setStatusBanner({ text: err?.message || 'Could not read history file.', isError: true });
    }
  };

  const handleConfirmHistoryImport = async () => {
    if (!pendingHistory) return;
    const target = pendingHistory;
    setPendingHistory(null);
    setBusy(true);
    setStatusBanner(null);
    try {
      const stats = await applyHistoryImport(target.preview);
      await loadOverview();
      setStatusBanner({
        text: `Imported ${stats.importedWorkouts} workout${stats.importedWorkouts === 1 ? '' : 's'} (${stats.importedSets} sets)${
          stats.createdExercises > 0 ? ` and ${stats.createdExercises} custom exercise${stats.createdExercises === 1 ? '' : 's'}` : ''
        }. PRs rebuilt.`,
      });
    } catch (err: any) {
      setStatusBanner({ text: err?.message || 'History import failed.', isError: true });
    } finally {
      setBusy(false);
    }
  };

  // --- Full Data Backup & Recovery ---
  const handleExportFullBackup = async () => {
    setStatusBanner(null);
    setBusy(true);
    try {
      const res = await exportBackupToShareSheet();
      await loadOverview();
      setStatusBanner({ text: res.message, isError: !res.ok });
    } catch (err: any) {
      setStatusBanner({ text: err?.message || 'Backup export failed.', isError: true });
    } finally {
      setBusy(false);
    }
  };

  const handlePickBackupFile = async () => {
    setStatusBanner(null);
    try {
      const picked = await readPickedJsonFile();
      if (picked.canceled || !picked.text) return;

      let parsed: unknown;
      try {
        parsed = JSON.parse(picked.text);
      } catch {
        setStatusBanner({ text: 'Selected backup is not valid JSON.', isError: true });
        return;
      }

      const res = validateBackupPayload(parsed, picked.byteLength);
      if (!res.ok) {
        setStatusBanner({ text: res.error, isError: true });
        return;
      }

      setPendingRestore({
        sourceLabel: picked.name || 'Backup File',
        backup: res.backup,
        summary: res.summary,
      });
    } catch (err: any) {
      setStatusBanner({ text: err?.message || 'Could not read backup file.', isError: true });
    }
  };

  const handlePreviewSnapshot = async (snap: LocalSnapshotMeta) => {
    setStatusBanner(null);
    const res = await readLocalAutoSnapshot(snap.filename);
    if (!res.ok) {
      setStatusBanner({ text: res.error, isError: true });
      return;
    }
    setPendingRestore({
      sourceLabel:
        snap.kind === 'pre-restore'
          ? 'Pre-Restore Safety Snapshot'
          : snap.kind === 'pre-history'
          ? 'Pre-Import Safety Snapshot'
          : 'Auto-Snapshot',
      backup: res.backup,
      summary: res.summary,
    });
  };

  const handleShareSnapshot = async (snap: LocalSnapshotMeta) => {
    setStatusBanner(null);
    setBusy(true);
    try {
      const res = await readLocalAutoSnapshot(snap.filename);
      if (!res.ok) {
        setStatusBanner({ text: res.error, isError: true });
        return;
      }
      const shared = await exportBackupToShareSheet(res.backup, snap.filename);
      setStatusBanner({ text: shared.message, isError: !shared.ok });
    } catch (err: any) {
      setStatusBanner({ text: err?.message || 'Could not share snapshot.', isError: true });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    const target = pendingRestore;
    setPendingRestore(null);
    setBusy(true);
    setStatusBanner(null);
    try {
      await restoreBackupPayload(target.backup);
      await loadOverview();
      setStatusBanner({
        text: `Restored ${target.summary.workoutsCount} workouts, ${target.summary.setsCount} sets, and ${target.summary.bodyMetricsCount} weigh-ins. A safety snapshot of your prior state was kept.`,
      });
    } catch (err: any) {
      setStatusBanner({
        text: err?.message || 'Restore failed — your existing data was left untouched.',
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <AmbientBackdrop />

      {/* Header */}
      <View style={[styles.topBar, { paddingTop: Math.max(14, insets.top + 8) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.8} style={styles.backBtn}>
          <ChevronLeft size={20} color={Colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.screenTitle}>SETTINGS &amp; DATA</Text>
          <Text style={styles.screenSub}>TEAM LIVERY, PLANS &amp; BACKUPS</Text>
        </View>
        {busy ? <ActivityIndicator size="small" color={Colors.primary} /> : null}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(36, insets.bottom + 24) },
        ]}
      >
        {statusBanner ? (
          <View
            style={[
              styles.statusBanner,
              statusBanner.isError ? styles.statusError : styles.statusSuccess,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                { color: statusBanner.isError ? Colors.danger : Colors.primary },
              ]}
            >
              {statusBanner.text}
            </Text>
            <TouchableOpacity onPress={() => setStatusBanner(null)}>
              <X size={15} color={statusBanner.isError ? Colors.danger : Colors.textSecondary} />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* 0. Appearance & Live Activity */}
        <View style={styles.sectionHeaderRow}>
          <Palette size={15} color={Colors.primary} />
          <Text style={styles.sectionHeader}>APPEARANCE</Text>
        </View>
        <Card style={styles.card}>
          <Text style={styles.subLabel}>MODE</Text>
          <View style={styles.modeTrack}>
            {(
              [
                { id: 'auto', label: 'Auto' },
                { id: 'dark', label: 'Dark' },
                { id: 'light', label: 'Light' },
              ] as { id: AppearanceMode; label: string }[]
            ).map((opt) => {
              const active = appearance === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.modeSegmentBtn, active && styles.modeSegmentBtnActive]}
                  onPress={() => setAppearance(opt.id)}
                  activeOpacity={0.82}
                >
                  <Text style={[styles.modeSegmentText, active && styles.modeSegmentTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.subLabel, { marginTop: 4 }]}>TEAM LIVERY</Text>
          <View style={styles.paletteGrid}>
            {THEME_PALETTES.map((p) => {
              const selected = paletteId === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  style={[
                    styles.paletteCard,
                    selected && styles.paletteCardActive,
                  ]}
                  onPress={() => setPalette(p.id as PaletteId)}
                  activeOpacity={0.82}
                >
                  <View style={styles.ribbon7}>
                    {p.swatches.map((hex, i) => (
                      <View
                        key={`${p.id}_${i}`}
                        style={[styles.ribbonStop, { backgroundColor: hex }]}
                      />
                    ))}
                  </View>
                  <View style={styles.paletteFooterRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.paletteName} numberOfLines={1}>
                        {p.name}
                      </Text>
                      <Text style={styles.paletteTagline} numberOfLines={1}>
                        {p.tagline}
                      </Text>
                    </View>
                    {selected ? (
                      <View style={styles.paletteCheckBadge}>
                        <Check size={11} color={Colors.buttonText} strokeWidth={3} />
                      </View>
                    ) : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.laDivider} />
          <View style={styles.laHeaderRow}>
            <Sparkles size={14} color={Colors.primary} />
            <Text style={styles.subLabel}>DYNAMIC ISLAND &amp; LOCK SCREEN TIMER</Text>
          </View>
          <View style={styles.segmentRow}>
            {(
              [
                { id: 'whole', label: 'Whole Workout' },
                { id: 'rest', label: 'Rest Only' },
                { id: 'off', label: 'Off' },
              ] as { id: LiveActivityMode; label: string }[]
            ).map((opt) => {
              const active = liveActivityMode === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => handleSelectLiveActivityMode(opt.id)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[styles.segmentText, active && styles.segmentTextActive]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        {/* 1. Training Plan */}
        <View style={styles.sectionHeaderRow}>
          <FileCode2 size={15} color={Colors.primary} />
          <Text style={styles.sectionHeader}>TRAINING PLAN</Text>
        </View>
        <Card style={styles.card}>
          <View style={styles.cardMetaRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>
                {activePlan ? activePlan.name : 'No active plan'}
              </Text>
              <Text style={styles.cardSub}>
                {activePlan
                  ? `${cycleLength} cycle slot${cycleLength === 1 ? '' : 's'}${
                      activePlan.durationWeeks ? ` · ${activePlan.durationWeeks} weeks` : ''
                    }`
                  : 'Import a .plan.json file to configure your rotation'}
              </Text>
            </View>
          </View>

          <View style={styles.btnRow}>
            <Button
              title="Edit Plan"
              variant="primary"
              size="sm"
              icon={<Edit3 size={14} color={Colors.buttonText} />}
              onPress={() => navigation.navigate('PlanEditor')}
              disabled={busy}
              style={{ flex: 1 }}
            />
            <Button
              title={activePlan ? 'Import' : 'Import Plan'}
              variant="secondary"
              size="sm"
              icon={<Upload size={14} color={Colors.text} />}
              onPress={() => navigation.navigate('PlanImport')}
              style={{ flex: 1 }}
            />
            <Button
              title="Export"
              variant="secondary"
              size="sm"
              icon={<Download size={14} color={Colors.text} />}
              onPress={handleExportPlan}
              disabled={busy}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        {/* 2. Past Lift History */}
        <View style={styles.sectionHeaderRow}>
          <History size={15} color={Colors.sky} />
          <Text style={styles.sectionHeader}>PAST LIFT HISTORY</Text>
        </View>
        <Card style={styles.card}>
          <Text style={styles.cardTitle}>Seed Previous Workouts</Text>
          <Text style={styles.cardSub}>
            Import past lifts from another app using a JSON file to populate Previous columns,
            Paste Prev, and PR baselines.
          </Text>

          <View style={styles.btnRow}>
            <Button
              title="Import History"
              variant="primary"
              size="sm"
              icon={<Upload size={14} color={Colors.buttonText} />}
              onPress={handlePickHistoryFile}
              disabled={busy}
              style={{ flex: 1 }}
            />
            <Button
              title="JSON Template"
              variant="secondary"
              size="sm"
              icon={<FileJson size={14} color={Colors.text} />}
              onPress={handleDownloadHistoryTemplate}
              disabled={busy}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        {/* 3. Data Backup & Recovery */}
        <View style={styles.sectionHeaderRow}>
          <Database size={15} color={Colors.success} />
          <Text style={styles.sectionHeader}>DATA BACKUP &amp; RECOVERY</Text>
        </View>
        <Card style={styles.card}>
          <View style={styles.statsStrip}>
            <View style={styles.statPill}>
              <Text style={styles.statNum}>{workoutsCount}</Text>
              <Text style={styles.statLbl}>Workouts</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statPill}>
              <Text style={styles.statNum}>{setsCount}</Text>
              <Text style={styles.statLbl}>Sets</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statPill}>
              <Text style={styles.statNum}>{metricsCount}</Text>
              <Text style={styles.statLbl}>Weigh-ins</Text>
            </View>
          </View>

          <Text style={styles.lastExportText}>
            Last exported: {formatTimestamp(lastExportedAt)}
          </Text>
          <Text style={styles.cardSub}>
            Exports everything into one .berzerk-backup.json file — tap Save to Files to store a
            copy in iCloud Drive or Google Drive.
          </Text>

          <View style={styles.btnRow}>
            <Button
              title="Export Backup"
              variant="primary"
              size="sm"
              icon={<Download size={14} color={Colors.buttonText} />}
              onPress={handleExportFullBackup}
              disabled={busy}
              style={{ flex: 1 }}
            />
            <Button
              title="Restore File"
              variant="secondary"
              size="sm"
              icon={<RotateCcw size={14} color={Colors.text} />}
              onPress={handlePickBackupFile}
              disabled={busy}
              style={{ flex: 1 }}
            />
          </View>

          {/* Expandable On-Device Rolling Snapshots */}
          <TouchableOpacity
            style={styles.snapshotsToggle}
            onPress={() => setSnapshotsExpanded((v) => !v)}
            activeOpacity={0.75}
          >
            <View style={styles.snapshotsToggleLeft}>
              <ShieldCheck size={15} color={Colors.primary} />
              <Text style={styles.snapshotsToggleText}>
                On-Device Auto-Snapshots ({snapshots.length})
              </Text>
            </View>
            {snapshotsExpanded ? (
              <ChevronUp size={16} color={Colors.textSecondary} />
            ) : (
              <ChevronDown size={16} color={Colors.textSecondary} />
            )}
          </TouchableOpacity>

          {snapshotsExpanded ? (
            <View style={styles.snapshotsList}>
              {snapshots.length === 0 ? (
                <Text style={styles.emptySnapsText}>
                  A silent local snapshot is saved automatically after each completed workout (last
                  7 kept on-device).
                </Text>
              ) : (
                snapshots.map((snap) => (
                  <View key={snap.filename} style={styles.snapRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.snapTitle}>
                        {snap.kind === 'pre-restore'
                          ? 'Pre-Restore Safety'
                          : snap.kind === 'pre-history'
                          ? 'Pre-History Safety'
                          : 'Auto-Snapshot'}
                      </Text>
                      <Text style={styles.snapMeta}>
                        {formatTimestamp(snap.createdAt)} · {snap.workoutsCount} workouts ·{' '}
                        {snap.setsCount} sets
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.snapActionBtn}
                      onPress={() => handleShareSnapshot(snap)}
                      accessibilityLabel="Share snapshot"
                    >
                      <Share2 size={14} color={Colors.textSecondary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.snapActionBtn, styles.snapRestoreBtn]}
                      onPress={() => handlePreviewSnapshot(snap)}
                      accessibilityLabel="Restore snapshot"
                    >
                      <RotateCcw size={13} color={Colors.primary} />
                      <Text style={styles.snapRestoreText}>Restore</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>
          ) : null}
        </Card>

        {/* Subtle Brand Footer Stamp */}
        <View style={styles.footerStamp}>
          <BerzerkMark size={18} />
          <Text style={styles.footerStampText}>BERZERK · V1.0</Text>
        </View>
      </ScrollView>

      {/* Restore Backup Preview Modal */}
      <Modal
        visible={pendingRestore !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingRestore(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Restore Backup?</Text>
              <TouchableOpacity onPress={() => setPendingRestore(null)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              Source: {pendingRestore?.sourceLabel} ({formatTimestamp(pendingRestore?.summary.exportedAt || null)})
            </Text>
            <View style={styles.previewBox}>
              <Text style={styles.previewLine}>
                • {pendingRestore?.summary.workoutsCount ?? 0} workouts ({pendingRestore?.summary.setsCount ?? 0} sets)
              </Text>
              <Text style={styles.previewLine}>
                • {pendingRestore?.summary.routinesCount ?? 0} active routines · {pendingRestore?.summary.plansCount ?? 0} plan(s)
              </Text>
              <Text style={styles.previewLine}>
                • {pendingRestore?.summary.bodyMetricsCount ?? 0} bodyweight entries · {pendingRestore?.summary.customExercisesCount ?? 0} custom exercises
              </Text>
            </View>
            <Text style={styles.safetyNote}>
              Your current database will be saved as an on-device Pre-Restore Safety Snapshot first,
              and restore runs atomically in a single transaction.
            </Text>
            <View style={styles.btnRow}>
              <Button
                title="Cancel"
                variant="secondary"
                size="md"
                onPress={() => setPendingRestore(null)}
                style={{ flex: 1 }}
              />
              <Button
                title="Restore Now"
                variant="primary"
                size="md"
                onPress={handleConfirmRestore}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Past History Import Preview Modal */}
      <Modal
        visible={pendingHistory !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingHistory(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Import Past Lifts?</Text>
              <TouchableOpacity onPress={() => setPendingHistory(null)}>
                <X size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>File: {pendingHistory?.filename}</Text>
            <View style={styles.previewBox}>
              <Text style={styles.previewLine}>
                • {pendingHistory?.preview.newWorkoutsCount ?? 0} new workout
                {pendingHistory?.preview.newWorkoutsCount === 1 ? '' : 's'} ({pendingHistory?.preview.totalSetsCount ?? 0} sets)
              </Text>
              {(pendingHistory?.preview.skippedDuplicatesCount ?? 0) > 0 ? (
                <Text style={styles.previewLine}>
                  • {pendingHistory?.preview.skippedDuplicatesCount} duplicate session(s) skipped
                </Text>
              ) : null}
              <Text style={styles.previewLine}>
                • {pendingHistory?.preview.matchedExercisesCount ?? 0} matched to BERZERK catalog
              </Text>
              {(pendingHistory?.preview.newCustomExercises.length ?? 0) > 0 ? (
                <Text style={styles.previewLine}>
                  • {pendingHistory?.preview.newCustomExercises.length} new custom exercise(s) will be created
                </Text>
              ) : null}
            </View>
            <View style={styles.btnRow}>
              <Button
                title="Cancel"
                variant="secondary"
                size="md"
                onPress={() => setPendingHistory(null)}
                style={{ flex: 1 }}
              />
              <Button
                title={
                  (pendingHistory?.preview.newWorkoutsCount ?? 0) === 0
                    ? 'Nothing New'
                    : 'Import History'
                }
                variant="primary"
                size="md"
                disabled={(pendingHistory?.preview.newWorkoutsCount ?? 0) === 0}
                onPress={handleConfirmHistoryImport}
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
  footerStamp: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 12,
    paddingBottom: 6,
    opacity: 0.72,
  },
  footerStampText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    letterSpacing: 1.4,
    color: Colors.textMuted,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: Colors.backgroundSecondary,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: {
    fontFamily: FontFamily.displayExtraBold,
    fontSize: 18,
    color: Colors.text,
    letterSpacing: 1.0,
  },
  screenSub: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 10,
    color: Colors.textMuted,
    letterSpacing: 0.7,
    marginTop: 2,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 20,
    gap: 14,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: 4,
    borderWidth: 1,
  },
  statusSuccess: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primaryBorder,
  },
  statusError: {
    backgroundColor: 'rgba(255, 69, 58, 0.14)',
    borderColor: Colors.danger,
  },
  statusText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  sectionHeader: {
    fontFamily: FontFamily.displayBold,
    fontSize: 12,
    color: Colors.textSecondary,
    letterSpacing: 1.1,
  },
  card: {
    padding: 16,
    gap: 11,
  },
  subLabel: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    color: Colors.textMuted,
    letterSpacing: 0.9,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 4,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
  },
  segmentText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  segmentTextActive: {
    color: Colors.primary,
  },
  modeTrack: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 6,
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 3,
  },
  modeSegmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeSegmentBtnActive: {
    backgroundColor: Colors.buttonBg,
  },
  modeSegmentText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  modeSegmentTextActive: {
    color: Colors.buttonText,
    fontWeight: '800',
  },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  paletteCard: {
    width: '48.2%',
    padding: 10,
    borderRadius: 6,
    backgroundColor: Colors.inputBg,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 9,
  },
  paletteCardFull: {
    width: '100%',
  },
  paletteCardActive: {
    borderColor: Colors.primary,
    borderWidth: 1.5,
    backgroundColor: Colors.primarySoft,
  },
  ribbon7: {
    flexDirection: 'row',
    height: 20,
    borderRadius: 3,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(128, 128, 128, 0.22)',
  },
  ribbonStop: {
    flex: 1,
  },
  paletteFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  paletteName: {
    fontFamily: FontFamily.displayBold,
    fontSize: 13,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: Colors.text,
  },
  paletteTagline: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  paletteCheckBadge: {
    width: 20,
    height: 20,
    borderRadius: 3,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  laDivider: {
    height: 1,
    backgroundColor: Colors.cardBorder,
    marginVertical: 2,
  },
  laHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
  },
  cardSub: {
    fontSize: 12,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cardElevated,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    paddingVertical: 10,
  },
  statPill: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 26,
    backgroundColor: Colors.cardBorder,
  },
  statNum: {
    fontSize: 16,
    fontWeight: '900',
    color: Colors.text,
  },
  statLbl: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginTop: 1,
  },
  lastExportText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  snapshotsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.cardBorder,
  },
  snapshotsToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  snapshotsToggleText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
  },
  snapshotsList: {
    gap: 8,
  },
  emptySnapsText: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 17,
  },
  snapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.cardElevated,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 10,
  },
  snapTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
  },
  snapMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  snapActionBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  snapRestoreBtn: {
    borderColor: Colors.primaryBorder,
    backgroundColor: Colors.primarySoft,
  },
  snapRestoreText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.primary,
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
    maxWidth: 390,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: 6,
    padding: 20,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: Colors.text,
  },
  modalSub: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  previewBox: {
    backgroundColor: Colors.cardElevated,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    padding: 12,
    gap: 6,
  },
  previewLine: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  safetyNote: {
    fontSize: 11,
    lineHeight: 16,
    color: Colors.textMuted,
  },
});
