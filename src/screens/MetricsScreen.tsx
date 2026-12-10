import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Platform,
  Keyboard,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import {
  Scale,
  Plus,
  Trophy,
  ChevronRight,
  BarChart3,
  Trash2,
  Layers,
  X,
  Upload,
  ShieldCheck,
} from 'lucide-react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { ChartLine } from '../components/ChartLine';
import { KeyboardDoneBar, useKeyboardHeight } from '../components/KeyboardDoneBar';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { GlassSurface } from '../components/GlassSurface';
import { BodyMetricRepository } from '../database/repositories/bodyMetricRepository';
import { PRRepository } from '../database/repositories/prRepository';
import { WorkoutLogRepository, VolumeStats } from '../database/repositories/workoutLogRepository';
import { syncBerzerkWidgets } from '../widgets/syncWidgets';
import { getTodayDateString, formatDate } from '../utils/dateUtils';
import { formatVolume } from '../utils/prCalculator';
import { BodyMetric, PersonalRecord } from '../types';

type ProgressTileKey = 'volume' | 'prs' | 'weight' | 'splits';

export const MetricsScreen: React.FC = () => {
  const { colors: Colors, isLight } = useTheme();
  const styles = useThemedStyles(createStyles);
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();

  const [activeTile, setActiveTile] = useState<ProgressTileKey>('weight');
  const [logModalVisible, setLogModalVisible] = useState(false);

  const [prs, setPrs] = useState<PersonalRecord[]>([]);
  const [metrics, setMetrics] = useState<BodyMetric[]>([]);
  const [volumeStats, setVolumeStats] = useState<VolumeStats | null>(null);
  const [rollingData, setRollingData] = useState<
    { date: string; value: number; secondaryValue?: number }[]
  >([]);
  const [weightInput, setWeightInput] = useState('');
  const [waistInput, setWaistInput] = useState('');
  const [chestInput, setChestInput] = useState('');
  const [armsInput, setArmsInput] = useState('');
  const [thighsInput, setThighsInput] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => getTodayDateString());
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const loadData = async () => {
    const [allPrs, list, rolling, volStats] = await Promise.all([
      PRRepository.getAll(),
      BodyMetricRepository.getAll(),
      BodyMetricRepository.getRollingAverages(),
      WorkoutLogRepository.getVolumeStats(),
    ]);
    setPrs(allPrs);
    setMetrics(list);
    setVolumeStats(volStats);

    setRollingData(
      rolling.map((r) => ({
        date: r.date,
        value: r.weight,
        secondaryValue: r.rollingAvg,
      }))
    );

    const latest = list[0];
    if (latest) {
      setWeightInput(String(latest.weightKg));
    }
  };

  useFocusEffect(
    useCallback(() => {
      setSelectedDate(getTodayDateString());
      loadData();
    }, [])
  );

  const openLogModal = () => {
    setSelectedDate(getTodayDateString());
    setFeedback(null);
    setLogModalVisible(true);
  };

  const handleSaveMetric = async () => {
    setFeedback(null);
    const numWeight = parseFloat(weightInput);
    if (!numWeight || numWeight <= 0) {
      setFeedback({
        text: "Enter a valid body weight in kg (e.g. 78.5) to log today's entry.",
        isError: true,
      });
      return;
    }

    Keyboard.dismiss();
    await BodyMetricRepository.save({
      dateString: selectedDate,
      weightKg: numWeight,
      waistCm: parseFloat(waistInput) || undefined,
      chestCm: parseFloat(chestInput) || undefined,
      armsCm: parseFloat(armsInput) || undefined,
      thighsCm: parseFloat(thighsInput) || undefined,
    });

    setWaistInput('');
    setChestInput('');
    setArmsInput('');
    setThighsInput('');
    setLogModalVisible(false);
    setActiveTile('weight');
    setFeedback({ text: `Logged ${numWeight} kg for ${selectedDate}.` });
    syncBerzerkWidgets().catch(() => {});
    loadData();
  };

  const handleDeleteMetric = async (id: string, dateLabel: string) => {
    await BodyMetricRepository.delete(id);
    setFeedback({ text: `Deleted entry for ${dateLabel}.` });
    syncBerzerkWidgets().catch(() => {});
    loadData();
  };

  const currentWeight = metrics[0]?.weightKg || 0;
  const currentRolling = rollingData[rollingData.length - 1]?.secondaryValue || currentWeight;
  const latestPr = prs[0];
  const topSplit = volumeStats?.volumeByGroup[0];
  const weekDelta = volumeStats?.weekDeltaPercent;

  return (
    <View style={styles.container}>
      <AmbientBackdrop />
      <Header
        title="Progress"
        subtitle="Tap any tile to inspect"
        rightAction={{
          icon: <Plus size={19} color={Colors.primary} strokeWidth={2.5} />,
          onPress: openLogModal,
        }}
      />

      <ScrollView
        style={styles.contentScroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 100 + insets.bottom },
        ]}
      >
        {feedback && !logModalVisible ? (
          <View style={styles.toastBanner}>
            <Text style={[styles.toastText, feedback.isError && { color: Colors.danger }]}>
              {feedback.text}
            </Text>
            <TouchableOpacity onPress={() => setFeedback(null)} hitSlop={8}>
              <X size={14} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* 2x2 Summary Tile Grid (Row 1: Bodyweight, Records | Row 2: Volume, Splits) */}
        <View style={styles.tileGrid}>
          {/* Row 1 */}
          <View style={styles.tileRow}>
            <TouchableOpacity
              style={styles.tileWrap}
              onPress={() => setActiveTile('weight')}
              activeOpacity={0.82}
            >
              <GlassSurface
                borderRadius={20}
                blurIntensity={isLight ? 56 : 48}
                tintColor={
                  activeTile === 'weight'
                    ? isLight
                      ? 'rgba(255, 255, 255, 0.66)'
                      : 'rgba(32, 36, 48, 0.62)'
                    : isLight
                    ? 'rgba(255, 255, 255, 0.44)'
                    : 'rgba(22, 25, 34, 0.42)'
                }
                style={[styles.tile, activeTile === 'weight' && styles.tileActive]}
              >
                <View style={styles.tileTop}>
                  <Text style={styles.tileLabel}>BODYWEIGHT</Text>
                  <View style={[styles.tileIconBox, { backgroundColor: Colors.inputBg }]}>
                    <Scale size={14} color={Colors.sky} />
                  </View>
                </View>
                <View>
                  <Text style={styles.tileValue} numberOfLines={1}>
                    {currentWeight > 0 ? `${currentWeight} kg` : '—'}
                  </Text>
                  <Text style={styles.tileSub} numberOfLines={1}>
                    {currentRolling > 0 ? `7d avg · ${currentRolling} kg` : 'Tap + to log weight'}
                  </Text>
                </View>
              </GlassSurface>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.tileWrap}
              onPress={() => setActiveTile('prs')}
              activeOpacity={0.82}
            >
              <GlassSurface
                borderRadius={20}
                blurIntensity={isLight ? 56 : 48}
                tintColor={
                  activeTile === 'prs'
                    ? isLight
                      ? 'rgba(255, 255, 255, 0.66)'
                      : 'rgba(32, 36, 48, 0.62)'
                    : isLight
                    ? 'rgba(255, 255, 255, 0.44)'
                    : 'rgba(22, 25, 34, 0.42)'
                }
                style={[styles.tile, activeTile === 'prs' && styles.tileActive]}
              >
                <View style={styles.tileTop}>
                  <Text style={styles.tileLabel}>RECORDS</Text>
                  <View style={[styles.tileIconBox, { backgroundColor: Colors.goldGlow }]}>
                    <Trophy size={14} color={Colors.gold} />
                  </View>
                </View>
                <View>
                  <Text style={styles.tileValue} numberOfLines={1}>
                    {prs.length} PR{prs.length === 1 ? '' : 's'}
                  </Text>
                  <Text style={styles.tileSub} numberOfLines={1}>
                    {latestPr ? `${latestPr.exerciseName} · ${latestPr.value} kg` : 'No PRs logged yet'}
                  </Text>
                </View>
              </GlassSurface>
            </TouchableOpacity>
          </View>

          {/* Row 2 */}
          <View style={styles.tileRow}>
            <TouchableOpacity
              style={styles.tileWrap}
              onPress={() => setActiveTile('volume')}
              activeOpacity={0.82}
            >
              <GlassSurface
                borderRadius={20}
                blurIntensity={isLight ? 56 : 48}
                tintColor={
                  activeTile === 'volume'
                    ? isLight
                      ? 'rgba(255, 255, 255, 0.66)'
                      : 'rgba(32, 36, 48, 0.62)'
                    : isLight
                    ? 'rgba(255, 255, 255, 0.44)'
                    : 'rgba(22, 25, 34, 0.42)'
                }
                style={[styles.tile, activeTile === 'volume' && styles.tileActive]}
              >
                <View style={styles.tileTop}>
                  <Text style={styles.tileLabel}>VOLUME</Text>
                  <View style={[styles.tileIconBox, { backgroundColor: Colors.primarySoft }]}>
                    <BarChart3 size={14} color={Colors.primary} />
                  </View>
                </View>
                <View>
                  <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
                    {formatVolume(volumeStats?.thisWeekVolume ?? 0)}
                  </Text>
                  {weekDelta !== null && weekDelta !== undefined ? (
                    <Text
                      style={[
                        styles.tileSub,
                        { color: weekDelta >= 0 ? Colors.success : Colors.danger, fontWeight: '700' },
                      ]}
                      numberOfLines={1}
                    >
                      {weekDelta >= 0 ? `+${weekDelta}%` : `${weekDelta}%`} vs last wk
                    </Text>
                  ) : (
                    <Text style={styles.tileSub} numberOfLines={1}>
                      This week · Mon–Sun
                    </Text>
                  )}
                </View>
              </GlassSurface>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.tileWrap}
              onPress={() => setActiveTile('splits')}
              activeOpacity={0.82}
            >
              <GlassSurface
                borderRadius={20}
                blurIntensity={isLight ? 56 : 48}
                tintColor={
                  activeTile === 'splits'
                    ? isLight
                      ? 'rgba(255, 255, 255, 0.66)'
                      : 'rgba(32, 36, 48, 0.62)'
                    : isLight
                    ? 'rgba(255, 255, 255, 0.44)'
                    : 'rgba(22, 25, 34, 0.42)'
                }
                style={[styles.tile, activeTile === 'splits' && styles.tileActive]}
              >
                <View style={styles.tileTop}>
                  <Text style={styles.tileLabel}>SPLITS</Text>
                  <View style={[styles.tileIconBox, { backgroundColor: Colors.accentSoft }]}>
                    <Layers size={14} color={Colors.accent} />
                  </View>
                </View>
                <View>
                  <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
                    {formatVolume(volumeStats?.allTimeVolume ?? 0, { allowTonnes: true })}
                  </Text>
                  <Text style={styles.tileSub} numberOfLines={1}>
                    {volumeStats?.totalWorkouts ?? 0} workout
                    {volumeStats?.totalWorkouts === 1 ? '' : 's'}
                    {topSplit ? ` · ${topSplit.group}` : ''}
                  </Text>
                </View>
              </GlassSurface>
            </TouchableOpacity>
          </View>
        </View>

        {/* Focused Detail Panel */}
        {activeTile === 'volume' ? (
          <Card style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <Text style={styles.detailTitle}>TRAINING VOLUME</Text>
              {weekDelta !== null && weekDelta !== undefined ? (
                <View
                  style={[
                    styles.deltaPill,
                    weekDelta >= 0 ? styles.deltaPillPos : styles.deltaPillNeg,
                  ]}
                >
                  <Text
                    style={[
                      styles.deltaPillText,
                      { color: weekDelta >= 0 ? Colors.success : Colors.danger },
                    ]}
                  >
                    {weekDelta >= 0 ? `+${weekDelta}%` : `${weekDelta}%`} vs last wk
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.statStrip}>
              <View style={styles.statStripItem}>
                <Text style={styles.statStripLabel}>ALL-TIME</Text>
                <Text style={[styles.statStripVal, { color: Colors.primary }]}>
                  {formatVolume(volumeStats?.allTimeVolume ?? 0, { allowTonnes: true })}
                </Text>
                <Text style={styles.statStripSub}>
                  {volumeStats?.totalWorkouts ?? 0} session{volumeStats?.totalWorkouts === 1 ? '' : 's'}
                </Text>
              </View>
              <View style={styles.stripDivider} />
              <View style={styles.statStripItem}>
                <Text style={styles.statStripLabel}>THIS WEEK</Text>
                <Text style={styles.statStripVal}>
                  {formatVolume(volumeStats?.thisWeekVolume ?? 0)}
                </Text>
                <Text style={styles.statStripSub}>Mon–Sun</Text>
              </View>
              <View style={styles.stripDivider} />
              <View style={styles.statStripItem}>
                <Text style={styles.statStripLabel}>THIS MONTH</Text>
                <Text style={styles.statStripVal}>
                  {formatVolume(volumeStats?.thisMonthVolume ?? 0)}
                </Text>
                <Text style={styles.statStripSub}>Cumulative</Text>
              </View>
            </View>

            <ChartLine
              data={volumeStats?.weeklyTrend || []}
              height={185}
              color={Colors.primary}
              unit="kg"
              title="WEEKLY VOLUME (8 WKS)"
            />
          </Card>
        ) : null}

        {activeTile === 'prs' ? (
          <Card style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <Text style={styles.detailTitle}>PERSONAL RECORDS ({prs.length})</Text>
              <TouchableOpacity
                style={styles.headerActionPill}
                onPress={() => navigation.navigate('Settings')}
                activeOpacity={0.75}
              >
                <Upload size={12} color={Colors.primary} />
                <Text style={styles.headerActionPillText}>Import History</Text>
              </TouchableOpacity>
            </View>

            {prs.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>
                  No PRs recorded yet. Complete sets during a workout (or import past lifts from Settings) to track 1RM and weight records.
                </Text>
              </View>
            ) : (
              <View>
                {prs.map((pr, idx) => (
                  <TouchableOpacity
                    key={pr.id}
                    style={[styles.listRow, idx > 0 && styles.listRowBorder]}
                    onPress={() =>
                      navigation.navigate('ExerciseDetail', { exerciseId: pr.exerciseId })
                    }
                    activeOpacity={0.75}
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.prExerciseName} numberOfLines={1}>
                        {pr.exerciseName}
                      </Text>
                      <Text style={styles.prMetaText} numberOfLines={1}>
                        {pr.prType === 'best_1rm' ? 'Estimated 1RM' : 'Heaviest Weight'} •{' '}
                        {pr.weight} kg × {pr.reps} reps
                      </Text>
                    </View>
                    <View style={styles.prRight}>
                      <Text style={styles.prValue}>{pr.value} kg</Text>
                      <ChevronRight size={15} color={Colors.textSecondary} />
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </Card>
        ) : null}

        {activeTile === 'weight' ? (
          <>
            <Card style={styles.detailCard}>
              <View style={styles.detailHeader}>
                <Text style={styles.detailTitle}>WEIGHT TREND</Text>
                <TouchableOpacity
                  style={styles.headerActionPill}
                  onPress={openLogModal}
                  activeOpacity={0.75}
                >
                  <Plus size={12} color={Colors.primary} />
                  <Text style={styles.headerActionPillText}>Log Weight</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.statsSummaryRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>LATEST WEIGHT</Text>
                  <Text style={styles.statValue}>
                    {currentWeight > 0 ? `${currentWeight} kg` : '—'}
                  </Text>
                </View>
                <View style={styles.stripDivider} />
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>7-DAY MOVING AVG</Text>
                  <Text style={[styles.statValue, { color: Colors.gold }]}>
                    {currentRolling > 0 ? `${currentRolling} kg` : '—'}
                  </Text>
                </View>
              </View>

              <Text style={styles.chartLegend}>
                Accent = Daily Weight • Gold = 7-Day Rolling Trend
              </Text>

              <ChartLine
                data={rollingData}
                height={185}
                color={Colors.primary}
                secondaryColor={Colors.gold}
                unit="kg"
                title="WEIGHT PROGRESSION"
              />
            </Card>

            <Card style={styles.detailCard}>
              <View style={styles.detailHeader}>
                <Text style={styles.detailTitle}>LOGGED ENTRIES ({metrics.length})</Text>
              </View>
              {metrics.length === 0 ? (
                <Text style={styles.emptyText}>No weight entries logged yet.</Text>
              ) : (
                metrics.map((m, idx) => (
                  <View key={m.id} style={[styles.listRow, idx > 0 && styles.listRowBorder]}>
                    <View>
                      <Text style={styles.tableDateText}>{formatDate(m.dateString)}</Text>
                      {m.waistCm || m.chestCm || m.armsCm || m.thighsCm ? (
                        <Text style={styles.tableMeasureSub}>
                          {[
                            m.waistCm ? `Waist ${m.waistCm}cm` : null,
                            m.chestCm ? `Chest ${m.chestCm}cm` : null,
                            m.armsCm ? `Arms ${m.armsCm}cm` : null,
                            m.thighsCm ? `Thighs ${m.thighsCm}cm` : null,
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.tableRightRow}>
                      <Text style={styles.tableWeightText}>{m.weightKg} kg</Text>
                      <TouchableOpacity
                        style={styles.metricDeleteBtn}
                        onPress={() => handleDeleteMetric(m.id, formatDate(m.dateString))}
                        activeOpacity={0.75}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete metric ${m.dateString}`}
                      >
                        <Trash2 size={14} color={Colors.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </Card>
          </>
        ) : null}

        {activeTile === 'splits' ? (
          <Card style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <Text style={styles.detailTitle}>VOLUME BY SPLIT</Text>
              <TouchableOpacity
                style={styles.headerActionPill}
                onPress={() => navigation.navigate('Settings')}
                activeOpacity={0.75}
              >
                <ShieldCheck size={12} color={Colors.primary} />
                <Text style={styles.headerActionPillText}>Backup &amp; Data</Text>
              </TouchableOpacity>
            </View>

            {!volumeStats || volumeStats.volumeByGroup.length === 0 ? (
              <Text style={styles.emptyText}>
                Complete workouts to see how your training volume distributes across Push, Pull, Legs, and other splits.
              </Text>
            ) : (
              <View style={{ gap: 12 }}>
                {(() => {
                  const maxGroupVol = Math.max(
                    1,
                    ...volumeStats.volumeByGroup.map((g) => g.volume)
                  );
                  return volumeStats.volumeByGroup.map((item) => (
                    <View key={item.group} style={styles.volumeGroupRow}>
                      <View style={styles.volumeGroupHeader}>
                        <View style={styles.volumeGroupLeft}>
                          <View
                            style={[styles.volumeGroupDot, { backgroundColor: item.color }]}
                          />
                          <Text style={styles.volumeGroupName}>{item.group}</Text>
                        </View>
                        <Text style={styles.volumeGroupAmount}>
                          {formatVolume(item.volume)} · {item.percentage}%
                        </Text>
                      </View>
                      <View style={styles.volumeTrack}>
                        <View
                          style={[
                            styles.volumeFill,
                            {
                              width: `${Math.max(4, Math.round((item.volume / maxGroupVol) * 100))}%`,
                              backgroundColor: item.color,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ));
                })()}
              </View>
            )}
          </Card>
        ) : null}
      </ScrollView>

      {/* Slide-Up Log Bodyweight & Measurements Modal */}
      <Modal
        visible={logModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setLogModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => {
              Keyboard.dismiss();
              setLogModalVisible(false);
            }}
          />
          <View
            style={[
              styles.modalSheet,
              {
                paddingBottom:
                  Math.max(24, insets.bottom + 12) + (keyboardHeight > 0 ? keyboardHeight : 0),
              },
            ]}
          >
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View style={styles.logHeaderLeft}>
                <Scale size={18} color={Colors.primary} />
                <View>
                  <Text style={styles.modalTitle}>Log Bodyweight</Text>
                  <Text style={styles.modalDateSub}>{formatDate(selectedDate)}</Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => {
                  Keyboard.dismiss();
                  setLogModalVisible(false);
                }}
              >
                <X size={16} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputFieldLabel}>BODY WEIGHT (KG)</Text>
            <View style={styles.weightInputWrapper}>
              <TextInput
                style={styles.weightInput}
                keyboardType="decimal-pad"
                placeholder="0.0"
                placeholderTextColor={Colors.textMuted}
                value={weightInput}
                onChangeText={setWeightInput}
              />
              <Text style={styles.unitLabel}>KG</Text>
            </View>

            {feedback && logModalVisible ? (
              <Text style={[styles.feedbackText, feedback.isError && { color: Colors.danger }]}>
                {feedback.text}
              </Text>
            ) : null}

            <Text style={styles.measurementsTitle}>OPTIONAL MEASUREMENTS (CM)</Text>
            <View style={styles.measurementsGrid}>
              <View style={styles.measureCol}>
                <Text style={styles.measureLabel}>WAIST</Text>
                <TextInput
                  style={styles.measureInput}
                  keyboardType="decimal-pad"
                  placeholder="cm"
                  placeholderTextColor={Colors.textMuted}
                  value={waistInput}
                  onChangeText={setWaistInput}
                />
              </View>
              <View style={styles.measureCol}>
                <Text style={styles.measureLabel}>CHEST</Text>
                <TextInput
                  style={styles.measureInput}
                  keyboardType="decimal-pad"
                  placeholder="cm"
                  placeholderTextColor={Colors.textMuted}
                  value={chestInput}
                  onChangeText={setChestInput}
                />
              </View>
              <View style={styles.measureCol}>
                <Text style={styles.measureLabel}>ARMS</Text>
                <TextInput
                  style={styles.measureInput}
                  keyboardType="decimal-pad"
                  placeholder="cm"
                  placeholderTextColor={Colors.textMuted}
                  value={armsInput}
                  onChangeText={setArmsInput}
                />
              </View>
              <View style={styles.measureCol}>
                <Text style={styles.measureLabel}>THIGHS</Text>
                <TextInput
                  style={styles.measureInput}
                  keyboardType="decimal-pad"
                  placeholder="cm"
                  placeholderTextColor={Colors.textMuted}
                  value={thighsInput}
                  onChangeText={setThighsInput}
                />
              </View>
            </View>

            <Button
              title="SAVE ENTRY"
              variant="primary"
              size="md"
              icon={<Plus size={16} color={Colors.buttonText} />}
              onPress={handleSaveMetric}
              style={{ width: '100%' }}
            />
          </View>
          <KeyboardDoneBar inModal label="Body metrics" />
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
    contentScroll: {
      flex: 1,
    },
    content: {
      padding: 20,
      paddingTop: 10,
      gap: 14,
    },
    toastBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: Colors.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 10,
    },
    toastText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '700',
      color: Colors.success,
    },
    tileGrid: {
      gap: 11,
    },
    tileRow: {
      flexDirection: 'row',
      gap: 11,
    },
    tileWrap: {
      flex: 1,
    },
    tile: {
      borderRadius: 6,
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      backgroundColor: Colors.card,
      padding: 13,
      minHeight: 108,
      justifyContent: 'space-between',
      overflow: 'hidden',
    },
    tileActive: {
      borderColor: Colors.primary,
      borderLeftWidth: 4,
      borderLeftColor: Colors.primary,
    },
    tileTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    tileLabel: {
      fontFamily: FontFamily.monoBold,
      fontSize: 10,
      letterSpacing: 0.9,
      color: Colors.textMuted,
    },
    tileIconBox: {
      width: 26,
      height: 26,
      borderRadius: 4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileValue: {
      fontFamily: FontFamily.monoBold,
      fontSize: 20,
      color: Colors.text,
      letterSpacing: -0.4,
      fontVariant: ['tabular-nums'],
    },
    tileSub: {
      fontFamily: FontFamily.monoMedium,
      fontSize: 10,
      color: Colors.textSecondary,
      marginTop: 3,
    },
    detailCard: {
      padding: 15,
      borderRadius: 6,
    },
    detailHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
      gap: 8,
    },
    detailTitle: {
      fontFamily: FontFamily.displayBold,
      fontSize: 12,
      letterSpacing: 1.0,
      color: Colors.textSecondary,
    },
    headerActionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: Colors.primarySoft,
      borderWidth: 1,
      borderColor: Colors.primaryBorder,
      borderRadius: 4,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    headerActionPillText: {
      fontFamily: FontFamily.monoBold,
      fontSize: 10,
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      color: Colors.primary,
    },
    deltaPill: {
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 3,
    },
    deltaPillPos: {
      backgroundColor: Colors.successGlow,
    },
    deltaPillNeg: {
      backgroundColor: 'rgba(255, 69, 58, 0.14)',
    },
    deltaPillText: {
      fontSize: 11,
      fontWeight: '800',
    },
    statStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: Colors.inputBg,
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 8,
      marginBottom: 14,
    },
    statStripItem: {
      flex: 1,
      alignItems: 'center',
      paddingHorizontal: 4,
    },
    statStripLabel: {
      fontSize: 9.5,
      fontWeight: '800',
      color: Colors.textMuted,
      letterSpacing: 0.5,
      marginBottom: 4,
    },
    statStripVal: {
      fontSize: 15,
      fontWeight: '900',
      color: Colors.text,
    },
    statStripSub: {
      fontSize: 10.5,
      fontWeight: '600',
      color: Colors.textSecondary,
      marginTop: 2,
    },
    stripDivider: {
      width: 1,
      height: 36,
      backgroundColor: Colors.cardBorder,
    },
    emptyBox: {
      paddingVertical: 8,
    },
    emptyText: {
      fontSize: 13,
      color: Colors.textSecondary,
      lineHeight: 19,
    },
    listRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 11,
    },
    listRowBorder: {
      borderTopWidth: 1,
      borderTopColor: Colors.cardBorder,
    },
    prExerciseName: {
      fontSize: 14,
      fontWeight: '700',
      color: Colors.text,
    },
    prMetaText: {
      fontSize: 11.5,
      color: Colors.textSecondary,
      marginTop: 2,
    },
    prRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    prValue: {
      fontSize: 15,
      fontWeight: '900',
      color: Colors.primary,
    },
    statsSummaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      marginBottom: 12,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: Colors.cardBorder,
    },
    statBox: {
      alignItems: 'center',
      flex: 1,
    },
    statLabel: {
      fontSize: 10,
      fontWeight: '800',
      color: Colors.textMuted,
      letterSpacing: 0.5,
    },
    statValue: {
      fontSize: 20,
      fontWeight: '900',
      color: Colors.text,
      marginTop: 3,
    },
    chartLegend: {
      fontSize: 11,
      color: Colors.textSecondary,
      textAlign: 'center',
      marginBottom: 10,
    },
    tableDateText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: Colors.text,
    },
    tableMeasureSub: {
      fontSize: 11,
      color: Colors.textSecondary,
      marginTop: 2,
    },
    tableWeightText: {
      fontSize: 14.5,
      fontWeight: '900',
      color: Colors.primary,
    },
    tableRightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    metricDeleteBtn: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: 'rgba(255, 69, 58, 0.14)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    volumeGroupRow: {
      gap: 6,
    },
    volumeGroupHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    volumeGroupLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    volumeGroupDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    volumeGroupName: {
      fontSize: 13,
      fontWeight: '700',
      color: Colors.text,
    },
    volumeGroupAmount: {
      fontSize: 12,
      fontWeight: '700',
      color: Colors.textSecondary,
    },
    volumeTrack: {
      height: 7,
      borderRadius: 4,
      backgroundColor: Colors.inputBg,
      overflow: 'hidden',
    },
    volumeFill: {
      height: '100%',
      borderRadius: 4,
    },
    // Slide-up Modal
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.58)',
      justifyContent: 'flex-end',
    },
    modalSheet: {
      backgroundColor: Colors.card,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      borderTopWidth: 1,
      borderColor: Colors.cardBorder,
      paddingHorizontal: 20,
      paddingTop: 12,
    },
    modalHandle: {
      width: 38,
      height: 4,
      borderRadius: 2,
      backgroundColor: Colors.textMuted,
      opacity: 0.4,
      alignSelf: 'center',
      marginBottom: 14,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    logHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    modalTitle: {
      fontSize: 17,
      fontWeight: '900',
      color: Colors.text,
    },
    modalDateSub: {
      fontSize: 12,
      fontWeight: '600',
      color: Colors.textSecondary,
      marginTop: 1,
    },
    modalCloseBtn: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: Colors.inputBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    inputFieldLabel: {
      fontSize: 10.5,
      fontWeight: '800',
      color: Colors.textSecondary,
      letterSpacing: 0.6,
      marginBottom: 6,
    },
    weightInputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: Colors.inputBg,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: Colors.inputBorder,
      paddingHorizontal: 14,
      height: 48,
      marginBottom: 12,
    },
    weightInput: {
      flex: 1,
      color: Colors.text,
      fontSize: 20,
      fontWeight: '900',
    },
    unitLabel: {
      fontSize: 12,
      fontWeight: '800',
      color: Colors.textSecondary,
    },
    feedbackText: {
      fontSize: 12,
      fontWeight: '600',
      color: Colors.success,
      marginBottom: 10,
    },
    measurementsTitle: {
      fontSize: 10.5,
      fontWeight: '800',
      color: Colors.textSecondary,
      letterSpacing: 0.6,
      marginBottom: 8,
    },
    measurementsGrid: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 16,
    },
    measureCol: {
      flex: 1,
      alignItems: 'center',
    },
    measureLabel: {
      fontSize: 9.5,
      fontWeight: '700',
      color: Colors.textMuted,
      marginBottom: 4,
    },
    measureInput: {
      width: '100%',
      backgroundColor: Colors.inputBg,
      color: Colors.text,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: Colors.inputBorder,
      paddingVertical: 8,
      textAlign: 'center',
      fontSize: 13,
      fontWeight: '700',
    },
  });
