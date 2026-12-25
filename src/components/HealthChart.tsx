import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import Svg, { Line, Circle, Polyline, Text as SvgText } from 'react-native-svg';
import { COLORS, RADII, SPACING } from '../constants/theme';

export interface ChartPoint {
  id: string;
  label: string;
  value: number;
  secondaryValue?: number;
  dateStr: string;
  detail: string;
}

interface HealthChartProps {
  title: string;
  unit: string;
  points: ChartPoint[];
  primaryLabel?: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  emptyText?: string;
}

export function HealthChart({
  title,
  unit,
  points,
  primaryLabel = 'Value',
  secondaryLabel = 'Diastolic',
  primaryColor = COLORS.primary,
  secondaryColor = COLORS.warning,
  emptyText = 'No readings recorded for this period yet.',
}: HealthChartProps) {
  const [selected, setSelected] = useState<ChartPoint | null>(null);
  const width = Math.min(Dimensions.get('window').width - 64, 360);
  const height = 180;
  const padX = 34;
  const padY = 20;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  if (points.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>{emptyText}</Text>
        </View>
      </View>
    );
  }

  const allVals = points.flatMap((p) =>
    p.secondaryValue !== undefined ? [p.value, p.secondaryValue] : [p.value]
  );
  const minVal = Math.max(0, Math.floor(Math.min(...allVals) * 0.85));
  const maxVal = Math.ceil(Math.max(...allVals) * 1.15) || 100;
  const range = maxVal - minVal || 1;

  const getX = (idx: number) =>
    points.length === 1 ? padX + chartW / 2 : padX + (idx / (points.length - 1)) * chartW;
  const getY = (val: number) => padY + chartH - ((val - minVal) / range) * chartH;

  const primaryLine = points.map((p, i) => `${getX(i)},${getY(p.value)}`).join(' ');
  const hasSecondary = points.some((p) => p.secondaryValue !== undefined);
  const secondaryLine = hasSecondary
    ? points
        .filter((p) => p.secondaryValue !== undefined)
        .map((p, i) => `${getX(i)},${getY(p.secondaryValue!)}`)
        .join(' ')
    : '';

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.unit}>{unit}</Text>
      </View>

      <Svg width={width} height={height}>
        {[0, 0.5, 1].map((t, idx) => {
          const y = padY + chartH * (1 - t);
          const val = Math.round(minVal + range * t);
          return (
            <React.Fragment key={idx}>
              <Line x1={padX} y1={y} x2={width - padX} y2={y} stroke={COLORS.border} strokeWidth="1" />
              <SvgText x={4} y={y + 4} fontSize="10" fill={COLORS.textSecondary}>
                {val}
              </SvgText>
            </React.Fragment>
          );
        })}

        {points.length > 1 && (
          <Polyline fill="none" stroke={primaryColor} strokeWidth="2.5" points={primaryLine} />
        )}
        {hasSecondary && points.length > 1 && (
          <Polyline fill="none" stroke={secondaryColor} strokeWidth="2.5" points={secondaryLine} />
        )}

        {points.map((p, i) => {
          const cx = getX(i);
          const cy = getY(p.value);
          return (
            <React.Fragment key={p.id}>
              <Circle
                cx={cx}
                cy={cy}
                r={selected?.id === p.id ? 6 : 4.5}
                fill={primaryColor}
                stroke={COLORS.white}
                strokeWidth="1.5"
                onPress={() => setSelected(p)}
              />
              {p.secondaryValue !== undefined && (
                <Circle
                  cx={cx}
                  cy={getY(p.secondaryValue)}
                  r={selected?.id === p.id ? 6 : 4.5}
                  fill={secondaryColor}
                  stroke={COLORS.white}
                  strokeWidth="1.5"
                  onPress={() => setSelected(p)}
                />
              )}
            </React.Fragment>
          );
        })}
      </Svg>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: primaryColor }]} />
          <Text style={styles.legendText}>{primaryLabel}</Text>
        </View>
        {hasSecondary && (
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: secondaryColor }]} />
            <Text style={styles.legendText}>{secondaryLabel}</Text>
          </View>
        )}
      </View>

      {selected ? (
        <View style={styles.tooltip}>
          <Text style={styles.tooltipTitle}>{selected.dateStr}</Text>
          <Text style={styles.tooltipDetail}>{selected.detail}</Text>
          <TouchableOpacity onPress={() => setSelected(null)}>
            <Text style={styles.dismissText}>Dismiss</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <Text style={styles.hintText}>Tap any point on the chart to inspect its reading</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
  unit: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  emptyBox: { paddingVertical: 28, alignItems: 'center' },
  emptyText: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center' },
  legendRow: { flexDirection: 'row', gap: 16, marginTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 13, color: COLORS.textSecondary },
  hintText: { fontSize: 12, color: COLORS.textSecondary, marginTop: 8 },
  tooltip: {
    marginTop: 10,
    backgroundColor: COLORS.primaryLight,
    padding: 10,
    borderRadius: RADII.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tooltipTitle: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  tooltipDetail: { fontSize: 13, color: COLORS.textPrimary, flex: 1, marginLeft: 8 },
  dismissText: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
});
