import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Switch, Platform } from 'react-native';
import { Bell, X, Minus, Plus, Send } from 'lucide-react-native';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { Button } from './Button';
import {
  buildTodayNotificationContent,
  formatReminderTime,
  getNotificationSettings,
  requestNotificationPermission,
  saveNotificationSettings,
  sendTestNotification,
  syncDailyWorkoutNotification,
} from '../utils/notifications';

interface DailyReminderModalProps {
  visible: boolean;
  onClose: () => void;
  onSettingsChanged?: (enabled: boolean) => void;
}

const PRESETS = [
  { label: '6:00 AM', hour: 6, minute: 0 },
  { label: '7:00 AM', hour: 7, minute: 0 },
  { label: '8:00 AM', hour: 8, minute: 0 },
  { label: '5:00 PM', hour: 17, minute: 0 },
  { label: '6:00 PM', hour: 18, minute: 0 },
];

export const DailyReminderModal: React.FC<DailyReminderModalProps> = ({
  visible,
  onClose,
  onSettingsChanged,
}) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [enabled, setEnabled] = useState(false);
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(0);
  const [preview, setPreview] = useState<{ title: string; body: string }>({
    title: "Today's Lift",
    body: '',
  });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setStatusMsg(null);
    const load = async () => {
      const s = await getNotificationSettings();
      setEnabled(s.enabled);
      setHour(s.hour);
      setMinute(s.minute);
      const p = await buildTodayNotificationContent();
      setPreview(p);
    };
    load();
  }, [visible]);

  const persist = async (nextEnabled: boolean, nextHour: number, nextMinute: number) => {
    await saveNotificationSettings({ enabled: nextEnabled, hour: nextHour, minute: nextMinute });
    await syncDailyWorkoutNotification();
    onSettingsChanged?.(nextEnabled);
  };

  const handleToggle = async (val: boolean) => {
    setStatusMsg(null);
    if (val && Platform.OS !== 'web') {
      const granted = await requestNotificationPermission();
      if (!granted) {
        setStatusMsg('Permission denied — enable notifications in device settings.');
        return;
      }
    }
    setEnabled(val);
    await persist(val, hour, minute);
  };

  const stepHour = async (delta: number) => {
    const nextH = (hour + delta + 24) % 24;
    setHour(nextH);
    await persist(enabled, nextH, minute);
  };

  const stepMinute = async (delta: number) => {
    const nextM = (minute + delta + 60) % 60;
    setMinute(nextM);
    await persist(enabled, hour, nextM);
  };

  const applyPreset = async (h: number, m: number) => {
    setHour(h);
    setMinute(m);
    await persist(enabled, h, m);
  };

  const handleTest = async () => {
    const res = await sendTestNotification();
    setStatusMsg(res.message);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Bell size={18} color={Colors.primary} />
              <Text style={styles.headerTitle}>DAILY REMINDER</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Workout Reminder</Text>
              <Text style={styles.toggleSub}>
                Daily push alert showing what lift (or rest) is up today
              </Text>
            </View>
            <Switch
              value={enabled}
              onValueChange={handleToggle}
              trackColor={{ false: Colors.cardBorder, true: Colors.primary }}
              thumbColor={enabled ? Colors.buttonText : Colors.textSecondary}
            />
          </View>

          {/* Time Picker */}
          <Text style={styles.sectionLabel}>NOTIFICATION TIME</Text>
          <View style={styles.timeCard}>
            <Text style={styles.timeReadout}>{formatReminderTime(hour, minute)}</Text>
            <View style={styles.stepperRow}>
              <View style={styles.stepperGroup}>
                <Text style={styles.stepperLabel}>HOUR</Text>
                <View style={styles.stepperBtns}>
                  <TouchableOpacity style={styles.stepBtn} onPress={() => stepHour(-1)}>
                    <Minus size={14} color={Colors.text} />
                  </TouchableOpacity>
                  <Text style={styles.stepVal}>{String(hour).padStart(2, '0')}</Text>
                  <TouchableOpacity style={styles.stepBtn} onPress={() => stepHour(1)}>
                    <Plus size={14} color={Colors.text} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.stepperGroup}>
                <Text style={styles.stepperLabel}>MINUTE</Text>
                <View style={styles.stepperBtns}>
                  <TouchableOpacity style={styles.stepBtn} onPress={() => stepMinute(-5)}>
                    <Minus size={14} color={Colors.text} />
                  </TouchableOpacity>
                  <Text style={styles.stepVal}>{String(minute).padStart(2, '0')}</Text>
                  <TouchableOpacity style={styles.stepBtn} onPress={() => stepMinute(5)}>
                    <Plus size={14} color={Colors.text} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <View style={styles.presetsRow}>
              {PRESETS.map((p) => {
                const active = hour === p.hour && minute === p.minute;
                return (
                  <TouchableOpacity
                    key={p.label}
                    style={[styles.presetChip, active && styles.presetChipActive]}
                    onPress={() => applyPreset(p.hour, p.minute)}
                  >
                    <Text style={[styles.presetText, active && styles.presetTextActive]}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Preview */}
          <Text style={styles.sectionLabel}>TODAY'S ALERT PREVIEW</Text>
          <View style={styles.previewCard}>
            <Text style={styles.previewTitle}>{preview.title}</Text>
            <Text style={styles.previewBody}>{preview.body}</Text>
          </View>

          {Platform.OS === 'web' ? (
            <Text style={styles.webNote}>
              Settings save everywhere, and scheduled push alerts fire on iOS/Android via Expo Go or a mobile build.
            </Text>
          ) : null}

          {statusMsg ? <Text style={styles.statusText}>{statusMsg}</Text> : null}

          <View style={styles.footerRow}>
            <Button
              title="Send Test"
              variant="secondary"
              size="sm"
              icon={<Send size={14} color={Colors.text} />}
              onPress={handleTest}
              style={{ flex: 1 }}
            />
            <Button title="Done" variant="primary" size="sm" onPress={onClose} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: Colors.card,
    borderRadius: 6,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    gap: 13,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontFamily: FontFamily.displayExtraBold,
    fontSize: 15,
    color: Colors.text,
    letterSpacing: 1.0,
  },
  closeBtn: {
    padding: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.cardElevated,
    padding: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  toggleTitle: {
    fontFamily: FontFamily.displayBold,
    fontSize: 14,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: Colors.text,
  },
  toggleSub: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  sectionLabel: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    color: Colors.textMuted,
    letterSpacing: 1.0,
  },
  timeCard: {
    backgroundColor: Colors.cardElevated,
    borderRadius: 6,
    padding: 13,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 12,
  },
  timeReadout: {
    fontFamily: FontFamily.monoBold,
    fontSize: 28,
    color: Colors.primary,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  stepperRow: {
    flexDirection: 'row',
    gap: 12,
  },
  stepperGroup: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  stepperLabel: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: Colors.textMuted,
  },
  stepperBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 4,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepVal: {
    fontFamily: FontFamily.monoBold,
    fontSize: 16,
    color: Colors.text,
    minWidth: 26,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
  presetChip: {
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 4,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  presetChipActive: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
  },
  presetText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 10,
    color: Colors.textSecondary,
  },
  presetTextActive: {
    color: Colors.primary,
  },
  previewCard: {
    backgroundColor: Colors.cardElevated,
    borderRadius: 6,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
  },
  previewTitle: {
    fontFamily: FontFamily.displayBold,
    fontSize: 13,
    letterSpacing: 0.5,
    color: Colors.text,
  },
  previewBody: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 3,
  },
  webNote: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 16,
  },
  statusText: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    color: Colors.primary,
    textAlign: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
});
