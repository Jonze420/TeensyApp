import React, { useEffect, useMemo, useRef } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';

const TRACK_HEIGHT = 116;
const THUMB_HEIGHT = 24;
const TRACK_INSET = 5;

export function PerformanceWheel({
  label,
  value,
  accent,
  onChange,
  onInteractionEnd,
  testID,
  accessibilityLabel,
}: {
  label: string;
  value: number;
  accent: string;
  onChange: (value: number) => void;
  onInteractionEnd?: () => void;
  testID: string;
  accessibilityLabel: string;
}) {
  const colors = useColors();
  const trackTop = useRef(0);
  const trackHeight = useRef(TRACK_HEIGHT);
  const valueRef = useRef(value);
  const callbacks = useRef({ onChange, onInteractionEnd });
  valueRef.current = value;

  useEffect(() => {
    callbacks.current = { onChange, onInteractionEnd };
  }, [onChange, onInteractionEnd]);

  const setFromPageY = (pageY: number) => {
    const usableHeight = Math.max(1, trackHeight.current - TRACK_INSET * 2);
    const next = 1 - (pageY - trackTop.current - TRACK_INSET) / usableHeight;
    callbacks.current.onChange(Math.min(1, Math.max(0, next)));
  };

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event, gesture) => {
      trackTop.current = gesture.y0 - event.nativeEvent.locationY;
      setFromPageY(gesture.y0);
    },
    onPanResponderMove: (_event, gesture) => setFromPageY(gesture.moveY),
    onPanResponderRelease: () => callbacks.current.onInteractionEnd?.(),
    onPanResponderTerminate: () => callbacks.current.onInteractionEnd?.(),
  }), []);

  const handleAccessibilityAction = (event: { nativeEvent: { actionName: string } }) => {
    const delta = event.nativeEvent.actionName === 'increment' ? 0.05 : -0.05;
    callbacks.current.onChange(Math.min(1, Math.max(0, valueRef.current + delta)));
    callbacks.current.onInteractionEnd?.();
  };
  const thumbTop = TRACK_INSET + (1 - Math.min(1, Math.max(0, value))) * (TRACK_HEIGHT - THUMB_HEIGHT - TRACK_INSET * 2);

  return (
    <View style={styles.wheelColumn}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100), text: `${Math.round(value * 100)} percent` }}
        accessibilityActions={[{ name: 'increment', label: `Increase ${label}` }, { name: 'decrement', label: `Decrease ${label}` }]}
        onAccessibilityAction={handleAccessibilityAction}
        onLayout={(event) => { trackHeight.current = event.nativeEvent.layout.height; }}
        testID={testID}
        style={[styles.track, { backgroundColor: colors.background, borderColor: colors.border }]}
        {...responder.panHandlers}
      >
        {label === 'PITCH' ? <View style={[styles.centerLine, { backgroundColor: colors.mutedForeground }]} /> : (
          <View style={[styles.modFill, { backgroundColor: `${accent}38`, height: `${value * 76}%` }]} />
        )}
        <View style={[styles.thumb, {
          top: thumbTop,
          borderColor: accent,
          backgroundColor: colors.card,
          shadowColor: accent,
        }]}>
          <View style={[styles.thumbBar, { backgroundColor: accent }]} />
        </View>
      </View>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wheelColumn: { alignItems: 'center', gap: 5, width: 52 },
  track: { width: 48, height: TRACK_HEIGHT, borderWidth: 1, borderRadius: 12, overflow: 'hidden', position: 'relative' },
  centerLine: { position: 'absolute', top: '50%', left: 0, right: 0, height: 1 },
  modFill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  thumb: { position: 'absolute', left: 3, right: 3, height: THUMB_HEIGHT, borderWidth: 2, borderRadius: 7, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.35, shadowRadius: 6, elevation: 3 },
  thumbBar: { height: 3, width: 20, borderRadius: 2 },
  label: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.9 },
});
