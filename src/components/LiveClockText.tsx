import React, { useEffect, useState } from 'react';
import { AppState, StyleProp, Text, TextStyle } from 'react-native';
import { formatElapsedTime } from '../utils/restRules';

interface ElapsedClockTextProps {
  startedAtMs: number;
  style?: StyleProp<TextStyle>;
}

function computeElapsed(startedAtMs: number): number {
  return Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));
}

/**
 * Isolated 1Hz wall-clock elapsed timer leaf component.
 * Only ticks while AppState is 'active' so parent screens (ActiveWorkoutScreen,
 * HomeScreen) render 0 times/sec while the clock runs.
 */
export const ElapsedClockText: React.FC<ElapsedClockTextProps> = React.memo(
  ({ startedAtMs, style }) => {
    const [elapsedSec, setElapsedSec] = useState<number>(() => computeElapsed(startedAtMs));

    useEffect(() => {
      let intervalId: ReturnType<typeof setInterval> | null = null;

      const startIfActive = () => {
        if (intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }
        if (AppState.currentState !== 'active') return;
        setElapsedSec(computeElapsed(startedAtMs));
        intervalId = setInterval(() => {
          setElapsedSec(computeElapsed(startedAtMs));
        }, 1000);
      };

      startIfActive();
      const sub = AppState.addEventListener('change', (nextState) => {
        if (nextState === 'active') {
          startIfActive();
        } else if (intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }
      });

      return () => {
        sub.remove();
        if (intervalId) clearInterval(intervalId);
      };
    }, [startedAtMs]);

    return <Text style={style}>{formatElapsedTime(elapsedSec)}</Text>;
  }
);
