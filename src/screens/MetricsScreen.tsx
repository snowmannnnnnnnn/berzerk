import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Platform, Keyboard, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Scale, Plus, Trophy, ChevronRight, BarChart3, Trash2, Settings } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { ChartLine } from '../components/ChartLine';
import { KeyboardDoneBar, useKeyboardHeight } from '../components/KeyboardDoneBar';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { BodyMetricRepository } from '../database/repositories/bodyMetricRepository';
import { PRRepository } from '../database/repositories/prRepository';
import { WorkoutLogRepository, VolumeStats } from '../database/repositories/workoutLogRepository';
import { getTodayDateString, formatDate } from '../utils/dateUtils';
import { formatVolume } from '../utils/prCalculator';
import { BodyMetric, PersonalRecord } from '../types';

export const MetricsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const [prs, setPrs] = useState<PersonalRecord[]>([]);
  const [metrics, setMetrics] = useState<BodyMetric[]>([]);
  const [volumeStats, setVolumeStats] = useState<VolumeStats | null>(null);
  const [rollingData, setRollingData] = useState<{ date: string; value: number; secondaryValue?: number }[]>([]);
  const [weightInput, setWeightInput] = useState('');
  const [waistInput, setWaistInput] = useState('');
  const [chestInput, setChestInput] = useState('');
  const [armsInput, setArmsInput] = useState('');
  const [thighsInput, setThighsInput] = useState('');
  const [selectedDate] = useState(getTodayDateString());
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
      loadData();
    }, [])
  );

  const handleSaveMetric = async () => {
    setFeedback(null);
    const numWeight = parseFloat(weightInput);
    if (!numWeight || numWeight <= 0) {
      setFeedback({ text: 'Enter a valid body weight in kg (e.g. 78.5) to log today\'s entry.', isError: true });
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

    setFeedback({ text: `Logged ${numWeight} kg for ${selectedDate}.` });
    loadData();
  };

  const handleDeleteMetric = async (id: string, dateLabel: string) => {
    await BodyMetricRepository.delete(id);
    setFeedback({ text: `Deleted entry for ${dateLabel}.` });
    loadData();
  };

  const currentWeight = metrics[0]?.weightKg || 0;
  const currentRolling = rollingData[rollingData.length - 1]?.secondaryValue || currentWeight;

  return (
    <View style={styles.container}>
      <AmbientBackdrop />
      <Header
        title="Progress"
        subtitle="Personal records & bodyweight trends"
        rightAction={{
          icon: <Settings size={19} color={Colors.textSecondary} />,
          onPress: () => navigation.navigate('Settings'),
        }}
      />

      <ScrollView
        style={styles.contentScroll}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 100 + insets.bottom + (keyboardHeight > 0 ? keyboardHeight + 40 : 0) },
        ]}
      >
        {/* Training Volume Section */}
        <View style={styles.sectionHeaderRow}>
          <BarChart3 size={16} color={Colors.primary} />
          <Text style={styles.sectionHeader}>TRAINING VOLUME</Text>
        </View>

        <Card style={styles.volumeSummaryCard}>
          <View style={styles.volumeTileRow}>
            <View style={styles.volumeTile}>
              <Text style={styles.volumeTileLabel}>ALL-TIME</Text>
              <Text style={[styles.volumeTileVal, { color: Colors.primary }]}>
                {formatVolume(volumeStats?.allTimeVolume ?? 0, { allowTonnes: true })}
              </Text>
              <Text style={styles.volumeTileSub}>
                {volumeStats?.totalWorkouts ?? 0} workout{volumeStats?.totalWorkouts === 1 ? '' : 's'}
              </Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.volumeTile}>
              <Text style={styles.volumeTileLabel}>THIS WEEK</Text>
              <Text style={styles.volumeTileVal}>
                {formatVolume(volumeStats?.thisWeekVolume ?? 0)}
              </Text>
              {volumeStats?.weekDeltaPercent !== null && volumeStats?.weekDeltaPercent !== undefined ? (
                <View
                  style={[
                    styles.volumeDeltaPill,
                    volumeStats.weekDeltaPercent >= 0
                      ? styles.volumeDeltaPos
                      : styles.volumeDeltaNeg,
                  ]}
                >
                  <Text
                    style={[
                      styles.volumeDeltaText,
                      {
                        color:
                          volumeStats.weekDeltaPercent >= 0 ? Colors.success : Colors.danger,
                      },
                    ]}
                  >
                    {volumeStats.weekDeltaPercent >= 0
                      ? `+${volumeStats.weekDeltaPercent}%`
                      : `${volumeStats.weekDeltaPercent}%`}{' '}
                    vs last wk
                  </Text>
                </View>
              ) : (
                <Text style={styles.volumeTileSub}>Mon–Sun</Text>
              )}
            </View>

            <View style={styles.divider} />

            <View style={styles.volumeTile}>
              <Text style={styles.volumeTileLabel}>THIS MONTH</Text>
              <Text style={styles.volumeTileVal}>
                {formatVolume(volumeStats?.thisMonthVolume ?? 0)}
              </Text>
              <Text style={styles.volumeTileSub}>Cumulative</Text>
            </View>
          </View>
        </Card>

        <Card style={styles.chartCard}>
          <ChartLine
            data={volumeStats?.weeklyTrend || []}
            height={180}
            color={Colors.primary}
            unit="kg"
            title="WEEKLY VOLUME (8 WKS)"
          />
        </Card>

        {volumeStats && volumeStats.volumeByGroup.length > 0 ? (
          <Card style={styles.volumeGroupCard}>
            <Text style={styles.volumeGroupTitle}>VOLUME BY SPLIT</Text>
            <View style={{ gap: 10 }}>
              {(() => {
                const maxGroupVol = Math.max(
                  1,
                  ...volumeStats.volumeByGroup.map((g) => g.volume)
                );
                return volumeStats.volumeByGroup.map((item) => (
                  <View key={item.group} style={styles.volumeGroupRow}>
                    <View style={styles.volumeGroupHeader}>
                      <View style={styles.volumeGroupLeft}>
                        <View style={[styles.volumeGroupDot, { backgroundColor: item.color }]} />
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
          </Card>
        ) : null}

        {/* Personal Records Section */}
        <View style={styles.sectionHeaderRow}>
          <Trophy size={16} color={Colors.gold} />
          <Text style={styles.sectionHeader}>PERSONAL RECORDS ({prs.length})</Text>
        </View>

        {prs.length === 0 ? (
          <Card style={styles.emptyPrCard}>
            <Text style={styles.emptyPrText}>
              No PRs recorded yet. Complete sets during a workout to automatically track 1RM and weight records.
            </Text>
          </Card>
        ) : (
          <View style={styles.prList}>
            {prs.map((pr) => (
              <Card
                key={pr.id}
                style={styles.prCard}
                onPress={() => navigation.navigate('ExerciseDetail', { exerciseId: pr.exerciseId })}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.prExerciseName}>{pr.exerciseName}</Text>
                  <Text style={styles.prMetaText}>
                    {pr.prType === 'best_1rm' ? 'Estimated 1RM' : 'Heaviest Weight'} • {pr.weight} kg × {pr.reps} reps
                  </Text>
                </View>
                <View style={styles.prRight}>
                  <Text style={styles.prValue}>{pr.value} kg</Text>
                  <ChevronRight size={16} color={Colors.textSecondary} />
                </View>
              </Card>
            ))}
          </View>
        )}

        {/* Bodyweight Quick Log Card */}
        <Text style={styles.sectionHeader}>BODYWEIGHT & MEASUREMENTS</Text>
        <Card style={styles.logCard}>
          <View style={styles.logCardHeader}>
            <View style={styles.logHeaderLeft}>
              <Scale size={18} color={Colors.primary} />
              <Text style={styles.logCardTitle}>LOG TODAY'S WEIGHT</Text>
            </View>
            <Text style={styles.dateLabel}>{formatDate(selectedDate)}</Text>
          </View>

          <Text style={styles.inputFieldLabel}>BODY WEIGHT (KG)</Text>

          <View style={styles.inputRow}>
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

            <Button
              title="LOG ENTRY"
              variant="primary"
              size="md"
              icon={<Plus size={16} color={Colors.buttonText} />}
              onPress={handleSaveMetric}
            />
          </View>

          {feedback ? (
            <Text style={[styles.feedbackText, feedback.isError && { color: Colors.danger }]}>
              {feedback.text}
            </Text>
          ) : null}

          <Text style={styles.measurementsTitle}>OPTIONAL MEASUREMENTS (CM):</Text>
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
        </Card>

        {/* Rolling Average & Weight Graph */}
        <Card style={styles.chartCard}>
          <View style={styles.statsSummaryRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>LATEST WEIGHT</Text>
              <Text style={styles.statValue}>
                {currentWeight > 0 ? `${currentWeight} kg` : '—'}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>7-DAY MOVING AVG</Text>
              <Text style={[styles.statValue, { color: Colors.gold }]}>
                {currentRolling > 0 ? `${currentRolling} kg` : '—'}
              </Text>
            </View>
          </View>

          <Text style={styles.chartLegend}>
            Lime = Daily Weight • Gold = 7-Day Rolling Trend
          </Text>

          <ChartLine
            data={rollingData}
            height={190}
            color={Colors.primary}
            secondaryColor={Colors.gold}
            unit="kg"
            title="WEIGHT PROGRESSION TREND"
          />
        </Card>

        <Text style={styles.sectionHeader}>LOGGED ENTRIES ({metrics.length})</Text>
        <Card style={styles.tableCard}>
          {metrics.length === 0 ? (
            <Text style={styles.emptyTableText}>No weight entries logged yet.</Text>
          ) : (
            metrics.map((m, idx) => (
              <View key={m.id} style={[styles.tableRow, idx > 0 && styles.tableRowBorder]}>
                <View>
                  <Text style={styles.tableDateText}>{formatDate(m.dateString)}</Text>
                  {m.waistCm || m.chestCm ? (
                    <Text style={styles.tableMeasureSub}>
                      Waist: {m.waistCm || '—'}cm • Chest: {m.chestCm || '—'}cm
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
      </ScrollView>
      <KeyboardDoneBar label="Body metrics" />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  contentScroll: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 110,
    gap: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 1,
    marginTop: 4,
  },
  emptyPrCard: {
    padding: 16,
  },
  emptyPrText: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  prList: {
    gap: 8,
  },
  prCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
  },
  prExerciseName: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
  },
  prMetaText: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  prRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  prValue: {
    fontSize: 16,
    fontWeight: '900',
    color: Colors.gold,
  },
  logCard: {
    padding: 18,
    gap: 12,
  },
  logCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: 0.5,
  },
  dateLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  inputFieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  weightInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.inputBg,
    borderRadius: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  weightInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 22,
    fontWeight: '900',
    color: Colors.text,
  },
  unitLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  measurementsTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
    marginTop: 4,
  },
  measurementsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  measureCol: {
    flex: 1,
  },
  measureLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginBottom: 4,
    textAlign: 'center',
  },
  measureInput: {
    backgroundColor: Colors.inputBg,
    borderRadius: 8,
    paddingVertical: 6,
    color: Colors.text,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  chartCard: {
    padding: 18,
  },
  statsSummaryRow: {
    flexDirection: 'row',
    backgroundColor: Colors.cardElevated,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  divider: {
    width: 1,
    backgroundColor: Colors.cardBorder,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
  },
  chartLegend: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 16,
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
  tableDateText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  tableMeasureSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  tableWeightText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.primary,
  },
  emptyTableText: {
    textAlign: 'center',
    color: Colors.textSecondary,
    paddingVertical: 20,
    fontSize: 13,
  },
  volumeSummaryCard: {
    padding: 14,
  },
  volumeTileRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  volumeTile: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
    gap: 3,
  },
  volumeTileLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },
  volumeTileVal: {
    fontSize: 15,
    fontWeight: '900',
    color: Colors.text,
    textAlign: 'center',
  },
  volumeTileSub: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  volumeDeltaPill: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  volumeDeltaPos: {
    backgroundColor: 'rgba(48, 209, 88, 0.14)',
  },
  volumeDeltaNeg: {
    backgroundColor: 'rgba(255, 69, 58, 0.14)',
  },
  volumeDeltaText: {
    fontSize: 10,
    fontWeight: '800',
  },
  volumeGroupCard: {
    padding: 16,
    gap: 12,
  },
  volumeGroupTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: 0.5,
  },
  volumeGroupRow: {
    gap: 5,
  },
  volumeGroupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  volumeGroupLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  volumeGroupDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  volumeGroupName: {
    fontSize: 13,
    fontWeight: '800',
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
    backgroundColor: Colors.cardElevated,
    overflow: 'hidden',
  },
  volumeFill: {
    height: '100%',
    borderRadius: 4,
  },
  tableRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metricDeleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 69, 58, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
