import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Vibration, Platform } from 'react-native';
import { Timer, X, Plus, Minus, RotateCcw, Volume2 } from 'lucide-react-native';
import { Colors } from '../theme/colors';

interface RestTimerModalProps {
  visible: boolean;
  onClose: () => void;
  initialSeconds?: number;
}

export const RestTimerModal: React.FC<RestTimerModalProps> = ({ visible, onClose, initialSeconds = 90 }) => {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [isActive, setIsActive] = useState(false);
  const [totalTime, setTotalTime] = useState(initialSeconds);

  useEffect(() => {
    if (visible) {
      setSecondsLeft(initialSeconds);
      setTotalTime(initialSeconds);
      setIsActive(true);
    } else {
      setIsActive(false);
    }
  }, [visible, initialSeconds]);

  useEffect(() => {
    let interval: any = null;
    if (isActive && secondsLeft > 0) {
      interval = setInterval(() => {
        setSecondsLeft((sec) => sec - 1);
      }, 1000);
    } else if (secondsLeft === 0 && isActive) {
      setIsActive(false);
      if (Platform.OS !== 'web') {
        Vibration.vibrate([0, 500, 200, 500]);
      }
    }
    return () => clearInterval(interval);
  }, [isActive, secondsLeft]);

  const addTime = (delta: number) => {
    setSecondsLeft((prev) => Math.max(5, prev + delta));
    setTotalTime((prev) => Math.max(5, prev + delta));
  };

  const setPreset = (sec: number) => {
    setSecondsLeft(sec);
    setTotalTime(sec);
    setIsActive(true);
  };

  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const progress = totalTime > 0 ? (totalTime - secondsLeft) / totalTime : 0;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <Timer size={20} color={Colors.primary} />
              <Text style={styles.headerTitle}>REST TIMER</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Time Display Circle */}
          <View style={styles.timerCircleContainer}>
            <View style={styles.timerCircle}>
              <Text style={styles.timeText}>{formatTime(secondsLeft)}</Text>
              <Text style={styles.timeSubtext}>
                {secondsLeft === 0 ? 'REST OVER! TIME TO LIFT' : isActive ? 'RECOVERY IN PROGRESS' : 'PAUSED'}
              </Text>
            </View>
          </View>

          {/* Adjustment Buttons */}
          <View style={styles.adjustRow}>
            <TouchableOpacity style={styles.adjustBtn} onPress={() => addTime(-15)}>
              <Minus size={18} color={Colors.text} />
              <Text style={styles.adjustText}>-15s</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.playBtn, isActive ? styles.playBtnActive : styles.playBtnPaused]}
              onPress={() => setIsActive(!isActive)}
            >
              <Text style={styles.playBtnText}>{isActive ? 'PAUSE' : 'RESUME'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.adjustBtn} onPress={() => addTime(15)}>
              <Plus size={18} color={Colors.text} />
              <Text style={styles.adjustText}>+15s</Text>
            </TouchableOpacity>
          </View>

          {/* Quick Presets */}
          <View style={styles.presetRow}>
            {[45, 60, 90, 120, 180].map((preset) => (
              <TouchableOpacity
                key={preset}
                style={[styles.presetBtn, totalTime === preset && styles.presetBtnSelected]}
                onPress={() => setPreset(preset)}
              >
                <Text style={[styles.presetText, totalTime === preset && styles.presetTextSelected]}>
                  {preset >= 60 ? `${preset / 60}m` : `${preset}s`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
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
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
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
  timerCircleContainer: {
    alignItems: 'center',
    marginVertical: 12,
  },
  timerCircle: {
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 4,
    borderColor: Colors.primary,
    backgroundColor: Colors.cardElevated,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 15,
  },
  timeText: {
    fontSize: 48,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: 1,
  },
  timeSubtext: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginTop: 4,
    letterSpacing: 0.5,
  },
  adjustRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
    gap: 12,
  },
  adjustBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: Colors.cardElevated,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  adjustText: {
    color: Colors.text,
    fontWeight: '700',
    fontSize: 13,
  },
  playBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  playBtnActive: {
    backgroundColor: Colors.danger,
  },
  playBtnPaused: {
    backgroundColor: Colors.success,
  },
  playBtnText: {
    color: Colors.buttonText,
    fontWeight: '800',
    fontSize: 14,
    letterSpacing: 0.5,
  },
  presetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  presetBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: Colors.cardElevated,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  presetBtnSelected: {
    backgroundColor: 'rgba(255, 59, 48, 0.2)',
    borderColor: Colors.primary,
  },
  presetText: {
    color: Colors.textSecondary,
    fontWeight: '700',
    fontSize: 12,
  },
  presetTextSelected: {
    color: Colors.primary,
  },
});
