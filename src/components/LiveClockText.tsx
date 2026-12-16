import React, { useEffect, useState } from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { formatElapsedTime } from '../utils/restRules';
import { subscribeForegroundTick } from '../utils/foregroundTicker';

interface ElapsedClockTextProps {
  startedAtMs: number;
  style?: StyleProp<TextStyle>;
}

function computeElapsed(startedAtMs: number): number {
  return Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));
}

/**
 * Isolated 1Hz wall-clock elapsed timer leaf component.
 * Subscribes to the shared foreground ticker only while focused and active
 * so parent screens and hidden background tabs render 0 times/sec.
 */
export const ElapsedClockText: React.FC<ElapsedClockTextProps> = React.memo(
  ({ startedAtMs, style }) => {
    const isFocused = useIsFocused();
    const [elapsedSec, setElapsedSec] = useState<number>(() => computeElapsed(startedAtMs));

    useEffect(() => {
      if (!isFocused) return;
      const sync = () => {
        const next = computeElapsed(startedAtMs);
        setElapsedSec((prev) => (prev === next ? prev : next));
      };
      sync();
      return subscribeForegroundTick(sync);
    }, [startedAtMs, isFocused]);

    return <Text style={style}>{formatElapsedTime(elapsedSec)}</Text>;
  }
);
