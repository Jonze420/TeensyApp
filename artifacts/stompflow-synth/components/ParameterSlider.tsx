import React, { useMemo, useRef } from 'react';
import { PanResponder, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useColors } from '@/hooks/useColors';

type ParameterSliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  formatValue?: (value: number) => string;
  onChange: (value: number) => void;
  layout?: 'row' | 'stack';
  testID?: string;
};

export function ParameterSlider({
  label,
  value,
  min,
  max,
  step,
  suffix = '',
  formatValue,
  onChange,
  layout = 'row',
  testID,
}: ParameterSliderProps) {
  const colors = useColors();
  const width = useRef(0);
  const currentValue = useRef(value);
  currentValue.current = value;

  const commit = (position: number) => {
    if (width.current <= 0) return;
    const progress = Math.min(1, Math.max(0, position / width.current));
    const stepped = min + Math.round((progress * (max - min)) / step) * step;
    const precision = Math.max(0, Math.min(5, String(step).split('.')[1]?.length ?? 0));
    onChange(Number(Math.min(max, Math.max(min, stepped)).toFixed(precision)));
  };

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event) => commit(event.nativeEvent.locationX),
    onPanResponderMove: (event) => commit(event.nativeEvent.locationX),
  }), [max, min, onChange, step]);

  const onLayout = (event: LayoutChangeEvent) => {
    width.current = event.nativeEvent.layout.width;
  };
  const progress = max === min ? 0 : Math.min(1, Math.max(0, (value - min) / (max - min)));
  const stepSize = Math.max(step, (max - min) / 100);
  const shownValue = formatValue ? formatValue(value) : `${value}${suffix}`;

  return (
    <View style={[styles.container, layout === 'row' ? styles.rowLayout : styles.stackLayout]}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
        <Text accessibilityLiveRegion="polite" style={[styles.value, { color: colors.foreground }]}>{shownValue}</Text>
      </View>
      <View
        {...panResponder.panHandlers}
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value }}
        accessibilityActions={[
          { name: 'increment', label: `Increase ${label}` },
          { name: 'decrement', label: `Decrease ${label}` },
        ]}
        onAccessibilityAction={(event) => {
          const change = event.nativeEvent.actionName === 'increment' ? stepSize : -stepSize;
          onChange(Number(Math.min(max, Math.max(min, value + change)).toFixed(5)));
        }}
        onLayout={onLayout}
        testID={testID}
        style={styles.touchTarget}
      >
        <View style={[styles.track, { backgroundColor: colors.border }]}>
          <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: colors.secondary }]} />
          <View
            style={[
              styles.thumb,
              {
                left: `${progress * 100}%`,
                backgroundColor: colors.primary,
                borderColor: colors.background,
              },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { minWidth: 0, flexGrow: 1, gap: 4 },
  rowLayout: { flexBasis: 145 },
  stackLayout: { width: '100%' },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  label: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.45, flexShrink: 1 },
  value: { fontFamily: 'Inter_600SemiBold', fontSize: 10, flexShrink: 0 },
  touchTarget: { height: 44, justifyContent: 'center', paddingHorizontal: 8 },
  track: { height: 4, borderRadius: 3, position: 'relative' },
  fill: { height: 4, borderRadius: 3 },
  thumb: {
    position: 'absolute',
    width: 15,
    height: 15,
    top: -5.5,
    marginLeft: -7.5,
    borderWidth: 1.5,
    borderRadius: 8,
  },
});
