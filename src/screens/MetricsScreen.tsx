import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Scale, Plus, TrendingDown, TrendingUp, Calendar, Ruler, Award } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { ChartLine } from '../components/ChartLine';
import { BodyMetricRepository } from '../database/repositories/bodyMetricRepository';
import { getTodayDateString, formatDate } from '../utils/dateUtils';
import { BodyMetric } from '../types';

export const MetricsScreen: React.FC = () => {
  const [metrics, setMetrics] = useState<BodyMetric[]>([]);
  const [rollingData, setRollingData] = useState<{ date: string; value: number; secondaryValue?: number }[]>([]);
  const [weightInput, setWeightInput] = useState('');
  const [waistInput, setWaistInput] = useState('');
  const [chestInput, setChestInput] = useState('');
  const [armsInput, setArmsInput] = useState('');
  const [thighsInput, setThighsInput] = useState('');
  const [selectedDate, setSelectedDate] = useState(getTodayDateString());

  const loadData = async () => {
    const list = await BodyMetricRepository.getAll();
    const rolling = await BodyMetricRepository.getRollingAverages();
    setMetrics(list);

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
    const numWeight = parseFloat(weightInput);
    if (!numWeight || numWeight <= 0) {
      Alert.alert('Invalid Weight', 'Please enter a valid body weight.');
      return;
    }

    await BodyMetricRepository.save({
      dateString: selectedDate,
      weightKg: numWeight,
      waistCm: parseFloat(waistInput) || undefined,
      chestCm: parseFloat(chestInput) || undefined,
      armsCm: parseFloat(armsInput) || undefined,
      thighsCm: parseFloat(thighsInput) || undefined,
    });

    Alert.alert('Logged', `Bodyweight of ${numWeight} kg logged for ${selectedDate}.`);
    loadData();
  };

  const currentWeight = metrics[0]?.weightKg || 0;
  const currentRolling = rollingData[rollingData.length - 1]?.secondaryValue || currentWeight;

  return (
    <View style={styles.container}>
      <Header title="BODY METRICS" subtitle="Weight logging & 7-day rolling trendlines" />

      <ScrollView style={styles.contentScroll} contentContainerStyle={styles.content}>
        {/* Quick Log Card */}
        <Card style={styles.logCard} glow>
          <View style={styles.logCardHeader}>
            <View style={styles.logHeaderLeft}>
              <Scale size={20} color={Colors.primary} />
              <Text style={styles.logCardTitle}>LOG TODAY'S WEIGHT</Text>
            </View>
            <Text style={styles.dateLabel}>{formatDate(selectedDate)}</Text>
          </View>

          <View style={styles.inputRow}>
            <View style={styles.weightInputWrapper}>
              <TextInput
                style={styles.weightInput}
                keyboardType="numeric"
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

          {/* Optional Measurements Row */}
          <Text style={styles.measurementsTitle}>OPTIONAL MEASUREMENTS (CM):</Text>
          <View style={styles.measurementsGrid}>
            <View style={styles.measureCol}>
              <Text style={styles.measureLabel}>WAIST</Text>
              <TextInput
                style={styles.measureInput}
                keyboardType="numeric"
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
                keyboardType="numeric"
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
                keyboardType="numeric"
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
                keyboardType="numeric"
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
            🔴 Solid Line = Daily Weight • 🟡 Dashed Line = 7-Day Rolling Trend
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

        {/* History Entries Table */}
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
                <Text style={styles.tableWeightText}>{m.weightKg} kg</Text>
              </View>
            ))
          )}
        </Card>
      </ScrollView>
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
    paddingBottom: 40,
    gap: 16,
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
  sectionHeader: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 1,
    marginTop: 8,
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
});
