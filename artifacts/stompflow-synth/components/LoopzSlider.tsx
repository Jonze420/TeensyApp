import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  formatValue?: (value: number) => string;
  accessibilityLabel: string;
  onChange: (value: number) => void;
  testID: string;
  fullWidth?: boolean;
  accentColor?: string;
  disabled?: boolean;
};

export function LoopzSlider({
  label,
  value,
  min,
  max,
  step,
  suffix = '',
  formatValue,
  accessibilityLabel,
  onChange,
  testID,
  fullWidth = false,
  accentColor,
  disabled = false,
}: Props) {
  const colors = useColors();
  const activeColor = accentColor ?? colors.primary;
  const [previewValue, setPreviewValue] = useState<number | null>(null);
  const previewRef = useRef(value);
  const rangeRef = useRef({ min, max, step });
  const widthRef = useRef(1);
  const draggingRef = useRef(false);
  const onChangeRef = useRef(onChange);
  rangeRef.current = { min, max, step };
  onChangeRef.current = onChange;
  if (!draggingRef.current && previewValue === null) previewRef.current = value;

  const displayValue = previewValue ?? value;
  const displayPercent = max > min ? Math.max(0, Math.min(100, (displayValue - min) / (max - min) * 100)) : 0;
  const displayText = formatValue ? formatValue(displayValue) : `${Math.round(displayValue)}${suffix}`;

  const snapValue = (raw: number) => {
    const range = rangeRef.current;
    const snapped = range.min + Math.round((raw - range.min) / range.step) * range.step;
    return Math.max(range.min, Math.min(range.max, Number(snapped.toFixed(5))));
  };

  const updateFromX = (x: number) => {
    const range = rangeRef.current;
    const ratio = Math.max(0, Math.min(1, (x - 12) / widthRef.current));
    const next = snapValue(range.min + ratio * (range.max - range.min));
    previewRef.current = next;
    setPreviewValue(next);
  };

  const finishDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    onChangeRef.current(previewRef.current);
    setPreviewValue(null);
  };

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !disabled,
    onMoveShouldSetPanResponder: () => !disabled,
    onPanResponderGrant: (event) => {
      draggingRef.current = true;
      updateFromX(event.nativeEvent.locationX);
    },
    onPanResponderMove: (event) => updateFromX(event.nativeEvent.locationX),
    onPanResponderRelease: finishDrag,
    onPanResponderTerminate: finishDrag,
    onPanResponderTerminationRequest: () => false,
  }), [disabled]);

  return (
    <View style={[styles.container, fullWidth && styles.fullWidth, disabled && styles.disabled]}>
      <View style={styles.heading}>
        <Text style={[styles.label, { color: colors.mutedForeground }]}>{label.toUpperCase()}</Text>
        <Text accessibilityLiveRegion="polite" style={[styles.readout, { color: activeColor }]}>{displayText}</Text>
      </View>
      <View
        {...panResponder.panHandlers}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled }}
        accessibilityValue={{ min, max, now: displayValue, text: displayText }}
        accessibilityActions={[
          { name: 'increment', label: `Increase ${label.toLowerCase()}` },
          { name: 'decrement', label: `Decrease ${label.toLowerCase()}` },
        ]}
        onAccessibilityAction={(event) => {
          if (disabled) return;
          const delta = event.nativeEvent.actionName === 'increment' ? step : -step;
          const next = snapValue(previewRef.current + delta);
          previewRef.current = next;
          onChangeRef.current(next);
          setPreviewValue(null);
        }}
        onLayout={(event) => { widthRef.current = Math.max(1, event.nativeEvent.layout.width - 24); }}
        style={styles.sliderTouch}
        testID={testID}
      >
        <View pointerEvents="none" style={[styles.rail, { backgroundColor: colors.border }]}>
          <View style={[styles.fill, { width: `${displayPercent}%`, backgroundColor: activeColor }]} />
          <View style={[styles.thumb, { left: `${displayPercent}%`, borderColor: activeColor, backgroundColor: colors.background }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexBasis: '46%', flexGrow: 1, minWidth: 110 },
  fullWidth: { flexBasis: '100%' },
  disabled: { opacity: 0.48 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.9 },
  readout: { fontFamily: 'Inter_700Bold', fontSize: 10, fontVariant: ['tabular-nums'] },
  sliderTouch: { height: 44, justifyContent: 'center' },
  rail: { position: 'absolute', left: 12, right: 12, height: 6, borderRadius: 3 },
  fill: { height: 6, borderRadius: 3 },
  thumb: { position: 'absolute', top: -8, width: 22, height: 22, marginLeft: -11, borderWidth: 2, borderRadius: 11 },
});
