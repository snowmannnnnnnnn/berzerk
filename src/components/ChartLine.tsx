import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Svg, { Path, Circle, Line, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { FontFamily, ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';

interface DataPoint {
  date: string;
  value: number;
  secondaryValue?: number;
}

interface ChartLineProps {
  data: DataPoint[];
  height?: number;
  color?: string;
  secondaryColor?: string;
  unit?: string;
  title?: string;
}

export const ChartLine: React.FC<ChartLineProps> = ({
  data,
  height = 180,
  color,
  secondaryColor,
  unit = 'kg',
  title,
}) => {
  const { colors: Colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const lineColor = color || Colors.primary;
  const lineSecondary = secondaryColor || Colors.gold;
  if (data.length === 0) {
    return (
      <View style={[styles.emptyContainer, { height }]}>
        <Text style={styles.emptyText}>Not enough data logged yet.</Text>
      </View>
    );
  }

  const screenWidth = Dimensions.get('window').width;
  const chartWidth = Math.min(screenWidth - 64, 400);
  const paddingX = 24;
  const paddingY = 24;
  const plotWidth = chartWidth - paddingX * 2;
  const plotHeight = height - paddingY * 2;

  const values = data.map((d) => d.value);
  if (data[0].secondaryValue !== undefined) {
    values.push(...data.map((d) => d.secondaryValue || d.value));
  }

  const minVal = Math.min(...values) * 0.95;
  const maxVal = Math.max(...values) * 1.05;
  const valRange = maxVal - minVal || 1;

  const getX = (index: number) => {
    if (data.length === 1) return paddingX + plotWidth / 2;
    return paddingX + (index / (data.length - 1)) * plotWidth;
  };

  const getY = (val: number) => {
    return paddingY + plotHeight - ((val - minVal) / valRange) * plotHeight;
  };

  // Build main line path
  let pathD = '';
  data.forEach((d, idx) => {
    const x = getX(idx);
    const y = getY(d.value);
    if (idx === 0) {
      pathD = `M ${x} ${y}`;
    } else {
      pathD += ` L ${x} ${y}`;
    }
  });

  // Build area fill path
  const areaD = `${pathD} L ${getX(data.length - 1)} ${paddingY + plotHeight} L ${getX(0)} ${paddingY + plotHeight} Z`;

  // Secondary path (if available e.g. rolling average)
  let secPathD = '';
  if (data[0].secondaryValue !== undefined) {
    data.forEach((d, idx) => {
      const x = getX(idx);
      const y = getY(d.secondaryValue || d.value);
      if (idx === 0) {
        secPathD = `M ${x} ${y}`;
      } else {
        secPathD += ` L ${x} ${y}`;
      }
    });
  }

  const latestVal = data[data.length - 1].value;
  const firstVal = data[0].value;
  const diff = Math.round((latestVal - firstVal) * 10) / 10;

  return (
    <View style={styles.container}>
      {title ? (
        <View style={styles.titleRow}>
          <Text style={styles.title}>{title}</Text>
          <Text style={[styles.diffBadge, diff >= 0 ? styles.diffPositive : styles.diffNegative]}>
            {diff >= 0 ? `+${diff}` : `${diff}`} {unit}
          </Text>
        </View>
      ) : null}

      <Svg width={chartWidth} height={height}>
        <Defs>
          <LinearGradient id="chartGlow" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={lineColor} stopOpacity="0.35" />
            <Stop offset="1" stopColor={lineColor} stopOpacity="0.0" />
          </LinearGradient>
        </Defs>

        {/* Grid lines */}
        <Line
          x1={paddingX}
          y1={paddingY}
          x2={chartWidth - paddingX}
          y2={paddingY}
          stroke={Colors.cardBorder}
          strokeDasharray="4 4"
        />
        <Line
          x1={paddingX}
          y1={paddingY + plotHeight / 2}
          x2={chartWidth - paddingX}
          y2={paddingY + plotHeight / 2}
          stroke={Colors.cardBorder}
          strokeDasharray="4 4"
        />
        <Line
          x1={paddingX}
          y1={paddingY + plotHeight}
          x2={chartWidth - paddingX}
          y2={paddingY + plotHeight}
          stroke={Colors.cardBorder}
        />

        {/* Main Line (sharp angular telemetry) */}
        <Path d={pathD} fill="none" stroke={lineColor} strokeWidth={2.5} strokeLinejoin="miter" />

        {/* Secondary Line (e.g. Rolling Avg) */}
        {secPathD ? (
          <Path
            d={secPathD}
            fill="none"
            stroke={lineSecondary}
            strokeWidth={1.75}
            strokeDasharray="4 4"
          />
        ) : null}

        {/* Data Points (square terminal node) */}
        {data.map((d, idx) => {
          const x = getX(idx);
          const y = getY(d.value);
          const isLast = idx === data.length - 1;
          if (isLast) {
            return (
              <Rect
                key={idx}
                x={x - 4.5}
                y={y - 4.5}
                width={9}
                height={9}
                fill={lineColor}
                stroke={Colors.background}
                strokeWidth={1.5}
              />
            );
          }
          return (
            <Circle
              key={idx}
              cx={x}
              cy={y}
              r={3}
              fill={Colors.card}
              stroke={lineColor}
              strokeWidth={1.75}
            />
          );
        })}
      </Svg>

      {/* Axis range labels */}
      <View style={styles.axisRow}>
        <Text style={styles.axisLabel}>{data[0].date.slice(5)}</Text>
        <Text style={styles.axisLabel}>
          Latest: {latestVal} {unit}
        </Text>
        <Text style={styles.axisLabel}>{data[data.length - 1].date.slice(5)}</Text>
      </View>
    </View>
  );
};

const createStyles = (Colors: ThemeColors) =>
  StyleSheet.create({
  container: {
    alignItems: 'center',
    width: '100%',
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginBottom: 8,
  },
  title: {
    fontFamily: FontFamily.displayBold,
    fontSize: 13,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: Colors.text,
  },
  diffBadge: {
    fontFamily: FontFamily.monoBold,
    fontSize: 11,
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 3,
    fontVariant: ['tabular-nums'],
  },
  diffPositive: {
    backgroundColor: Colors.successGlow,
    color: Colors.success,
  },
  diffNegative: {
    backgroundColor: Colors.primarySoft,
    color: Colors.danger,
  },
  emptyContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.cardElevated,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    width: '100%',
  },
  emptyText: {
    fontFamily: FontFamily.monoMedium,
    color: Colors.textSecondary,
    fontSize: 12,
  },
  axisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 12,
    marginTop: 4,
  },
  axisLabel: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 10,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
