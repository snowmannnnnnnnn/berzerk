import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, ScrollView } from 'react-native';
import { Disc, X } from 'lucide-react-native';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { getNestedRadius } from '../theme/radius';
import { GlassSurface } from './GlassSurface';
import { KeyboardDoneBar } from './KeyboardDoneBar';
import { calculatePlates } from '../utils/plateCalculator';

interface PlateCalculatorModalProps {
  visible: boolean;
  onClose: () => void;
  targetWeight?: number;
  unit?: 'kg' | 'lbs';
}

export const PlateCalculatorModal: React.FC<PlateCalculatorModalProps> = ({
  visible,
  onClose,
  targetWeight = 100,
  unit = 'kg',
}) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [weight, setWeight] = useState(targetWeight.toString());
  const [currentUnit, setCurrentUnit] = useState<'kg' | 'lbs'>(unit);

  const numWeight = parseFloat(weight) || 0;
  const breakdown = calculatePlates(numWeight, currentUnit);

  const plateEntries = Object.entries(breakdown.platesPerSide).sort(
    ([a], [b]) => parseFloat(b) - parseFloat(a)
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <GlassSurface borderRadius={20} blurIntensity={65} style={styles.container}>
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Disc size={20} color={Colors.primary} />
              <Text style={styles.headerTitle}>PLATE CALCULATOR</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Explicit label above input */}
          <Text style={styles.inputFieldLabel}>TARGET WEIGHT ({currentUnit.toUpperCase()})</Text>

          {/* Target Weight Input & Unit Toggle */}
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={weight}
              onChangeText={setWeight}
              keyboardType="decimal-pad"
              placeholder="e.g. 100"
              placeholderTextColor={Colors.textMuted}
            />
            <View style={styles.unitToggle}>
              <TouchableOpacity
                style={[styles.unitBtn, currentUnit === 'kg' && styles.unitBtnActive]}
                onPress={() => setCurrentUnit('kg')}
              >
                <Text style={[styles.unitBtnText, currentUnit === 'kg' && styles.unitBtnTextActive]}>KG</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.unitBtn, currentUnit === 'lbs' && styles.unitBtnActive]}
                onPress={() => setCurrentUnit('lbs')}
              >
                <Text style={[styles.unitBtnText, currentUnit === 'lbs' && styles.unitBtnTextActive]}>LBS</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Bar & Per Side Summary */}
          <View style={styles.summaryBox}>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>BARBELL</Text>
              <Text style={styles.summaryVal}>
                {breakdown.barWeight} {currentUnit}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>EACH SIDE</Text>
              <Text style={styles.summaryVal}>
                {breakdown.weightPerSide} {currentUnit}
              </Text>
            </View>
          </View>

          {/* Visual Plates Per Side */}
          <Text style={styles.sectionTitle}>LOAD ON EACH SIDE:</Text>
          {plateEntries.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>Only the barbell needed!</Text>
            </View>
          ) : (
            <View style={styles.platesList}>
              {plateEntries.map(([plateWeight, count]) => (
                <View key={plateWeight} style={styles.plateRow}>
                  <View style={[styles.plateDisc, getPlateColor(parseFloat(plateWeight), currentUnit)]}>
                    <Text style={styles.plateDiscText}>{plateWeight}</Text>
                  </View>
                  <Text style={styles.plateCountText}>
                    x {count} {count > 1 ? 'plates' : 'plate'}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {breakdown.remainder > 0 ? (
            <Text style={styles.remainderText}>
              * Remaining un-plated weight: {breakdown.remainder} {currentUnit}
            </Text>
          ) : null}
        </GlassSurface>
      </View>
      <KeyboardDoneBar inModal label="Target weight" />
    </Modal>
  );
};

const getPlateColor = (plate: number, unit: 'kg' | 'lbs') => {
  if (unit === 'kg') {
    if (plate >= 25) return { backgroundColor: '#FF3B30', borderColor: '#FF453A' }; // Red
    if (plate >= 20) return { backgroundColor: '#0A84FF', borderColor: '#409CFF' }; // Blue
    if (plate >= 15) return { backgroundColor: '#FFD60A', borderColor: '#FFE040' }; // Yellow
    if (plate >= 10) return { backgroundColor: '#30D158', borderColor: '#52E072' }; // Green
    if (plate >= 5) return { backgroundColor: '#FFFFFF', borderColor: '#E5E5EA' }; // White
    return { backgroundColor: '#636366', borderColor: '#8E8E93' };
  } else {
    if (plate >= 45) return { backgroundColor: '#0A84FF', borderColor: '#409CFF' };
    if (plate >= 35) return { backgroundColor: '#FFD60A', borderColor: '#FFE040' };
    if (plate >= 25) return { backgroundColor: '#30D158', borderColor: '#52E072' };
    if (plate >= 10) return { backgroundColor: '#FFFFFF', borderColor: '#E5E5EA' };
    return { backgroundColor: '#636366', borderColor: '#8E8E93' };
  }
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    maxWidth: 380,
    padding: 24,
  },
  inputFieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textSecondary,
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: 1,
  },
  closeBtn: {
    padding: 4,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  input: {
    flex: 1,
    backgroundColor: Colors.inputBg,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.text,
    fontSize: 18,
    fontWeight: '800',
    borderWidth: 1,
    borderColor: Colors.inputBorder,
  },
  unitToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.cardElevated,
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  unitBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  unitBtnActive: {
    backgroundColor: Colors.primary,
  },
  unitBtnText: {
    color: Colors.textSecondary,
    fontWeight: '700',
    fontSize: 12,
  },
  unitBtnTextActive: {
    color: Colors.buttonText,
  },
  summaryBox: {
    flexDirection: 'row',
    backgroundColor: Colors.cardElevated,
    borderRadius: getNestedRadius(20, 1, 24, 12),
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  divider: {
    width: 1,
    backgroundColor: Colors.cardBorder,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  summaryVal: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  platesList: {
    gap: 8,
    marginBottom: 12,
  },
  plateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.cardElevated,
    padding: 8,
    borderRadius: 10,
  },
  plateDisc: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  plateDiscText: {
    color: '#000000',
    fontWeight: '900',
    fontSize: 12,
  },
  plateCountText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  emptyBox: {
    padding: 16,
    alignItems: 'center',
    backgroundColor: Colors.cardElevated,
    borderRadius: 10,
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  remainderText: {
    fontSize: 11,
    color: Colors.warning,
    fontWeight: '600',
    marginTop: 8,
  },
});
