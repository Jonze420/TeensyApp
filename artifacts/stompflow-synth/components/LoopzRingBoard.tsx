import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { LoopzLayer } from '@/contexts/LoopzContext';
import { useColors } from '@/hooks/useColors';

type Props = {
  tracks: LoopzLayer[];
  progress: number;
  size: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onOffset: (id: string, value: number) => void;
};

type ActiveDrag = {
  id: string;
  angleDelta: number;
  offsetPct: number;
};

function accentAt(index: number, colors: ReturnType<typeof useColors>) {
  return index % 3 === 0 ? colors.primary : index % 3 === 1 ? colors.secondary : colors.accentForeground;
}

function angleAt(x: number, y: number, center: number) {
  return (Math.atan2(x - center, center - y) / (Math.PI * 2) + 1) % 1;
}

export function LoopzRingBoard({ tracks, progress, size, selectedId, onSelect, onOffset }: Props) {
  const colors = useColors();
  const center = size / 2;
  const outerRadius = Math.max(52, center - 22);
  const ringStep = tracks.length > 1 ? Math.max(7, (outerRadius - 48) / (tracks.length - 1)) : 0;
  const [preview, setPreview] = useState<{ id: string; offsetPct: number } | null>(null);
  const activeDragRef = useRef<ActiveDrag | null>(null);
  const tracksRef = useRef(tracks);
  const selectedIdRef = useRef(selectedId);
  const callbackRef = useRef(onOffset);
  const selectRef = useRef(onSelect);
  const geometryRef = useRef({ size, center, outerRadius, ringStep });
  tracksRef.current = tracks;
  selectedIdRef.current = selectedId;
  callbackRef.current = onOffset;
  selectRef.current = onSelect;
  geometryRef.current = { size, center, outerRadius, ringStep };

  const nearestTrack = (x: number, y: number) => {
    const geometry = geometryRef.current;
    let nearestId: string | null = null;
    let nearestDistance = 36;
    tracksRef.current.forEach((track, index) => {
      const radius = Math.max(48, geometry.outerRadius - index * geometry.ringStep);
      const angle = (track.offsetPct / 100) * Math.PI * 2;
      const handleX = geometry.center + radius * Math.sin(angle);
      const handleY = geometry.center - radius * Math.cos(angle);
      const distance = Math.hypot(x - handleX, y - handleY);
      const tiedSelected = Math.abs(distance - nearestDistance) < 0.5 && track.id === selectedIdRef.current;
      if (distance < nearestDistance || tiedSelected) {
        nearestDistance = distance;
        nearestId = track.id;
      }
    });
    return nearestId;
  };

  const moveTrack = (x: number, y: number) => {
    const drag = activeDragRef.current;
    if (!drag) return;
    const geometry = geometryRef.current;
    const offsetPct = ((angleAt(x, y, geometry.center) + drag.angleDelta) % 1 + 1) % 1 * 100;
    drag.offsetPct = Math.round(offsetPct * 10) / 10;
    setPreview({ id: drag.id, offsetPct: drag.offsetPct });
  };

  const finishDrag = () => {
    const drag = activeDragRef.current;
    if (drag) callbackRef.current(drag.id, drag.offsetPct);
    activeDragRef.current = null;
    setPreview(null);
  };

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: (event) => nearestTrack(event.nativeEvent.locationX, event.nativeEvent.locationY) !== null,
    onMoveShouldSetPanResponder: () => activeDragRef.current !== null,
    onPanResponderGrant: (event) => {
      const id = nearestTrack(event.nativeEvent.locationX, event.nativeEvent.locationY);
      const track = tracksRef.current.find((item) => item.id === id);
      if (!id || !track) return;
      const pointerAngle = angleAt(event.nativeEvent.locationX, event.nativeEvent.locationY, geometryRef.current.center);
      let angleDelta = track.offsetPct / 100 - pointerAngle;
      if (angleDelta > 0.5) angleDelta -= 1;
      if (angleDelta < -0.5) angleDelta += 1;
      activeDragRef.current = { id, angleDelta, offsetPct: track.offsetPct };
      selectRef.current(id);
    },
    onPanResponderMove: (event) => moveTrack(event.nativeEvent.locationX, event.nativeEvent.locationY),
    onPanResponderRelease: finishDrag,
    onPanResponderTerminate: finishDrag,
    onPanResponderTerminationRequest: () => false,
  }), []);

  return (
    <View style={styles.wrapper}>
      <View
        {...panResponder.panHandlers}
        accessible={false}
        style={[
          styles.board,
          { width: size, height: size, backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          {tracks.map((track, index) => {
            const radius = Math.max(48, outerRadius - index * ringStep);
            const isSelected = track.id === selectedId;
            return (
              <Circle
                key={track.id}
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={track.muted ? colors.mutedForeground : accentAt(index, colors)}
                strokeOpacity={track.muted ? 0.24 : 0.7}
                strokeWidth={isSelected ? 2 : 1}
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
          const offsetPct = preview?.id === track.id ? preview.offsetPct : track.offsetPct;
          const angle = (offsetPct / 100) * Math.PI * 2;
          const x = center + radius * Math.sin(angle);
          const y = center - radius * Math.cos(angle);
          const accent = accentAt(index, colors);
          const isSelected = track.id === selectedId;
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
                onSelect(track.id);
              }}
              style={[
                styles.handle,
                {
                  left: x - 18,
                  top: y - 18,
                  backgroundColor: isSelected ? accent : colors.background,
                  borderColor: accent,
                  opacity: track.muted ? 0.45 : 1,
                  zIndex: isSelected ? 2 : 1,
                },
              ]}
              testID={`loopz-ring-${track.id}`}
            >
              <Text style={[styles.handleText, { color: isSelected ? colors.background : accent }]}>{String(index + 1).padStart(2, '0')}</Text>
              <Text style={[styles.handleGrip, { color: isSelected ? colors.background : accent }]}>⋮⋮</Text>
            </View>
          );
        })}
      </View>
      <Text style={[styles.caption, { color: colors.mutedForeground }]}>
        {tracks.length ? 'Grab a numbered ring handle or use Start offset in Layers to set the next playback.' : 'Your recorded layers will appear as movable rings.'}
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
  handle: { position: 'absolute', width: 36, height: 36, borderWidth: 2, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  handleText: { fontFamily: 'Inter_700Bold', fontSize: 9, lineHeight: 11 },
  handleGrip: { fontFamily: 'Inter_700Bold', fontSize: 7, lineHeight: 8, letterSpacing: -1 },
  caption: { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 4, textAlign: 'center' },
});
