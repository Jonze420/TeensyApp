import React, { useMemo, useRef } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { LoopzLayer } from '@/contexts/LoopzContext';
import { useColors } from '@/hooks/useColors';

type Props = {
  tracks: LoopzLayer[];
  progress: number;
  size: number;
  onOffset: (id: string, value: number) => void;
};

function accentAt(index: number, colors: ReturnType<typeof useColors>) {
  return index % 3 === 0 ? colors.primary : index % 3 === 1 ? colors.secondary : colors.accentForeground;
}

export function LoopzRingBoard({ tracks, progress, size, onOffset }: Props) {
  const colors = useColors();
  const center = size / 2;
  const outerRadius = Math.max(52, center - 22);
  const ringStep = tracks.length > 1 ? Math.max(7, (outerRadius - 48) / (tracks.length - 1)) : 0;
  const activeIdRef = useRef<string | null>(null);
  const tracksRef = useRef(tracks);
  const callbackRef = useRef(onOffset);
  const geometryRef = useRef({ size, center, outerRadius, ringStep });
  tracksRef.current = tracks;
  callbackRef.current = onOffset;
  geometryRef.current = { size, center, outerRadius, ringStep };

  const nearestTrack = (x: number, y: number) => {
    const geometry = geometryRef.current;
    let nearestId: string | null = null;
    let nearestDistance = 23;
    tracksRef.current.forEach((track, index) => {
      const radius = Math.max(48, geometry.outerRadius - index * geometry.ringStep);
      const angle = (track.offsetPct / 100) * Math.PI * 2;
      const handleX = geometry.center + radius * Math.sin(angle);
      const handleY = geometry.center - radius * Math.cos(angle);
      const distance = Math.hypot(x - handleX, y - handleY);
      if (distance <= nearestDistance) {
        nearestDistance = distance;
        nearestId = track.id;
      }
    });
    return nearestId;
  };

  const moveTrack = (id: string | null, x: number, y: number) => {
    if (!id) return;
    const geometry = geometryRef.current;
    const angle = Math.atan2(x - geometry.center, geometry.center - y);
    callbackRef.current(id, (angle / (Math.PI * 2) + 1) % 1 * 100);
  };

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: (event) => nearestTrack(event.nativeEvent.locationX, event.nativeEvent.locationY) !== null,
    onMoveShouldSetPanResponder: () => activeIdRef.current !== null,
    onPanResponderGrant: (event) => {
      const id = nearestTrack(event.nativeEvent.locationX, event.nativeEvent.locationY);
      activeIdRef.current = id;
      moveTrack(id, event.nativeEvent.locationX, event.nativeEvent.locationY);
    },
    onPanResponderMove: (event) => moveTrack(activeIdRef.current, event.nativeEvent.locationX, event.nativeEvent.locationY),
    onPanResponderRelease: () => { activeIdRef.current = null; },
    onPanResponderTerminate: () => { activeIdRef.current = null; },
    onPanResponderTerminationRequest: () => false,
  }), []);

  return (
    <View style={styles.wrapper}>
      <View
        {...panResponder.panHandlers}
        accessibilityRole="image"
        accessibilityLabel={`${tracks.length} LOOPZ layer rings. Drag a numbered handle to adjust its start offset.`}
        style={[
          styles.board,
          { width: size, height: size, backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          {tracks.map((track, index) => {
            const radius = Math.max(48, outerRadius - index * ringStep);
            return (
              <Circle
                key={track.id}
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={track.muted ? colors.mutedForeground : accentAt(index, colors)}
                strokeOpacity={track.muted ? 0.24 : 0.7}
                strokeWidth={1}
              />
            );
          })}
          <Circle
            cx={center + outerRadius * Math.sin(progress * Math.PI * 2)}
            cy={center - outerRadius * Math.cos(progress * Math.PI * 2)}
            r={5}
            fill={colors.foreground}
            stroke={colors.background}
            strokeWidth={2}
          />
        </Svg>
        <View style={[styles.center, { borderColor: colors.border, backgroundColor: colors.background }]}>
          <Text style={[styles.centerNumber, { color: colors.primary }]}>{String(tracks.length).padStart(2, '0')}</Text>
          <Text style={[styles.centerLabel, { color: colors.mutedForeground }]}>LAYERS</Text>
        </View>
        {tracks.map((track, index) => {
          const radius = Math.max(48, outerRadius - index * ringStep);
          const angle = (track.offsetPct / 100) * Math.PI * 2;
          const x = center + radius * Math.sin(angle);
          const y = center - radius * Math.cos(angle);
          const accent = accentAt(index, colors);
          return (
            <View
              key={track.id}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={`${track.name} start offset`}
              accessibilityValue={{ min: 0, max: 100, now: Math.round(track.offsetPct), text: `${Math.round(track.offsetPct)} percent` }}
              accessibilityActions={[{ name: 'increment', label: 'Move offset forward' }, { name: 'decrement', label: 'Move offset backward' }]}
              onAccessibilityAction={(event) => {
                const delta = event.nativeEvent.actionName === 'increment' ? 1 : -1;
                onOffset(track.id, (track.offsetPct + delta + 100) % 100);
              }}
              style={[
                styles.handle,
                {
                  left: x - 15,
                  top: y - 15,
                  backgroundColor: colors.background,
                  borderColor: accent,
                  opacity: track.muted ? 0.45 : 1,
                },
              ]}
              testID={`loopz-ring-${track.id}`}
            >
              <Text style={[styles.handleText, { color: accent }]}>{index + 1}</Text>
            </View>
          );
        })}
      </View>
      <Text style={[styles.caption, { color: colors.mutedForeground }]}>
        {tracks.length ? 'Drag a handle to set its start offset for next playback.' : 'Your recorded layers will appear as movable rings.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', justifyContent: 'center', paddingVertical: 3 },
  board: { borderWidth: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { width: 78, height: 78, borderWidth: 1, borderRadius: 39, alignItems: 'center', justifyContent: 'center' },
  centerNumber: { fontFamily: 'Inter_700Bold', fontSize: 25, lineHeight: 28 },
  centerLabel: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.2, marginTop: 2 },
  handle: { position: 'absolute', width: 30, height: 30, borderWidth: 2, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  handleText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  caption: { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 4, textAlign: 'center' },
});
