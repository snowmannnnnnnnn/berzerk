import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { ArrowLeft, Upload, CheckCircle2, AlertCircle, FileCode2, Sparkles } from 'lucide-react-native';
import { Colors } from '../theme/colors';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { validatePlan } from '../plan/validatePlan';
import { applyImport, ImportPreviewSummary, previewImport } from '../plan/importPlan';
import { PlanFileV1, PlanValidationError } from '../plan/planTypes';
import program4Plan from '../../plan-format/program-4.plan.json';

export const PlanImportScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [fileName, setFileName] = useState<string | null>(null);
  const [errors, setErrors] = useState<PlanValidationError[]>([]);
  const [validatedPlan, setValidatedPlan] = useState<PlanFileV1 | null>(null);
  const [preview, setPreview] = useState<ImportPreviewSummary | null>(null);
  const [importing, setImporting] = useState(false);

  const processRawJson = async (rawObj: unknown, name: string) => {
    setFileName(name);
    setErrors([]);
    setValidatedPlan(null);
    setPreview(null);

    const res = validatePlan(rawObj);
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }

    const summary = await previewImport(res.plan);
    setValidatedPlan(res.plan);
    setPreview(summary);
  };

  const handlePickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      let textContent = '';

      if (Platform.OS === 'web' && asset.file) {
        textContent = await asset.file.text();
      } else if (Platform.OS === 'web') {
        const resp = await fetch(asset.uri);
        textContent = await resp.text();
      } else {
        const { File } = require('expo-file-system') as typeof import('expo-file-system');
        textContent = await new File(asset.uri).text();
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(textContent);
      } catch (parseErr: any) {
        setFileName(asset.name);
        setErrors([{ path: 'JSON', message: `Invalid JSON syntax: ${parseErr?.message || 'Parse error'}` }]);
        return;
      }

      await processRawJson(parsed, asset.name);
    } catch (err: any) {
      setErrors([{ path: 'File', message: err?.message || 'Could not read selected file.' }]);
    }
  };

  const handleLoadProgram4 = async () => {
    await processRawJson(program4Plan, 'program-4.plan.json (bundled)');
  };

  const handleConfirmImport = async () => {
    if (!validatedPlan) return;
    setImporting(true);
    try {
      await applyImport(validatedPlan);
      navigation.navigate('MainTabs', { screen: 'Home' });
    } finally {
      setImporting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.topBar, { paddingTop: Math.max(14, insets.top + 8) }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <ArrowLeft size={20} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>IMPORT PLAN</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Card style={styles.actionCard}>
          <FileCode2 size={28} color={Colors.primary} />
          <Text style={styles.cardTitle}>Load a .plan.json file</Text>
          <Text style={styles.cardSub}>
            Convert any workout plan using `plan-format/PLAN_FORMAT.md` and your AI tool, then pick the JSON file here. Everything is checked strictly before importing.
          </Text>

          <Button
            title="Pick .plan.json file"
            variant="primary"
            size="md"
            icon={<Upload size={16} color={Colors.buttonText} />}
            onPress={handlePickFile}
            style={{ width: '100%' }}
          />

          <TouchableOpacity style={styles.bundledBtn} onPress={handleLoadProgram4}>
            <Sparkles size={14} color={Colors.accent} />
            <Text style={styles.bundledBtnText}>Or load bundled Snowman – Program 4</Text>
          </TouchableOpacity>
        </Card>

        {fileName ? (
          <Text style={styles.fileLabel}>Selected: {fileName}</Text>
        ) : null}

        {errors.length > 0 ? (
          <Card style={styles.errorCard}>
            <View style={styles.statusHeader}>
              <AlertCircle size={18} color={Colors.danger} />
              <Text style={styles.errorTitle}>
                Validation failed ({errors.length} issue{errors.length === 1 ? '' : 's'})
              </Text>
            </View>
            <Text style={styles.errorHint}>Nothing was imported. Fix these in your JSON and retry:</Text>
            <View style={styles.errorList}>
              {errors.map((e, idx) => (
                <View key={idx} style={styles.errorRow}>
                  <Text style={styles.errorPath}>{e.path}</Text>
                  <Text style={styles.errorMsg}>{e.message}</Text>
                </View>
              ))}
            </View>
          </Card>
        ) : null}

        {preview && validatedPlan ? (
          <Card style={styles.previewCard} glow>
            <View style={styles.statusHeader}>
              <CheckCircle2 size={18} color={Colors.success} />
              <Text style={styles.previewTitle}>Ready to import: {preview.planName}</Text>
            </View>

            <View style={styles.metaGrid}>
              <View style={styles.metaBox}>
                <Text style={styles.metaVal}>{validatedPlan.days.length}</Text>
                <Text style={styles.metaLbl}>WORKOUT DAYS</Text>
              </View>
              <View style={styles.metaBox}>
                <Text style={styles.metaVal}>
                  {preview.cycleLength} ({preview.restDaysInCycle} rest)
                </Text>
                <Text style={styles.metaLbl}>CYCLE SLOTS</Text>
              </View>
              <View style={styles.metaBox}>
                <Text style={styles.metaVal}>+{preview.newExercisesCount}</Text>
                <Text style={styles.metaLbl}>NEW EXERCISES</Text>
              </View>
            </View>

            {preview.daysToAdd.length > 0 ? (
              <Text style={styles.summaryLine}>
                Add: {preview.daysToAdd.join(', ')}
              </Text>
            ) : null}
            {preview.daysToUpdate.length > 0 ? (
              <Text style={styles.summaryLine}>
                Update in place: {preview.daysToUpdate.join(', ')}
              </Text>
            ) : null}
            {preview.daysToArchive.length > 0 ? (
              <Text style={styles.summaryLine}>
                Archive old routines: {preview.daysToArchive.join(', ')}
              </Text>
            ) : null}
            {preview.deloadCount > 0 ? (
              <Text style={styles.summaryLine}>Deload windows: {preview.deloadCount}</Text>
            ) : null}

            <Button
              title={preview.isUpdate ? 'Confirm & Update Plan' : 'Confirm & Import Plan'}
              variant="primary"
              size="lg"
              loading={importing}
              onPress={handleConfirmImport}
              style={{ marginTop: 6 }}
            />
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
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
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.cardElevated,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  actionCard: {
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: Colors.text,
  },
  cardSub: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  bundledBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  bundledBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.accent,
  },
  fileLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  errorCard: {
    padding: 16,
    borderColor: Colors.danger,
    gap: 10,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.danger,
  },
  errorHint: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  errorList: {
    gap: 8,
  },
  errorRow: {
    backgroundColor: Colors.cardElevated,
    padding: 10,
    borderRadius: 8,
  },
  errorPath: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.warning,
  },
  errorMsg: {
    fontSize: 12,
    color: Colors.text,
    marginTop: 2,
  },
  previewCard: {
    padding: 18,
    gap: 12,
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: Colors.success,
    flex: 1,
  },
  metaGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  metaBox: {
    flex: 1,
    backgroundColor: Colors.cardElevated,
    padding: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  metaVal: {
    fontSize: 15,
    fontWeight: '900',
    color: Colors.text,
  },
  metaLbl: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  summaryLine: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
});
