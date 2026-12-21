import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { StudioState } from '@/constants/studio';
import type { LoopzContextValue } from '@/contexts/LoopzContext';
import { LoopzRingBoard } from '@/components/LoopzRingBoard';
import { StatusMessage } from '@/components/StudioUI';
import { useColors } from '@/hooks/useColors';

type Props = {
  state: StudioState;
  update: (partial: Partial<StudioState>) => void;
  loopz: LoopzContextValue;
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onOpenSession: () => void;
  sessionOpen: boolean;
  onOpenLayerEditor: (id: string) => void;
};

export function LoopzSessionConsole({
  loopz,
  selectedLayerId,
  onSelectLayer,
  onOpenLayerEditor,
}: Props) {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const wide = width >= 600 || width > height;
  const ringSize = wide
    ? Math.min(250, Math.max(210, Math.min(width * 0.35, height * 0.62)))
    : Math.min(250, Math.max(210, width - 160));
  const selectedLayer = loopz.layers.find((layer) => layer.id === selectedLayerId) ?? null;
  const selectedIndex = selectedLayer ? loopz.layers.findIndex((layer) => layer.id === selectedLayer.id) : -1;
  const previewingSelected = loopz.phase === 'playing' && loopz.playingLayerId === selectedLayer?.id;
  const previewDisabled = loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing';

  return (
    <View style={[styles.console, wide && styles.wideConsole, { borderColor: colors.border, backgroundColor: colors.card }]}>
      <View style={[styles.consoleHeading, wide && styles.wideHeading]}>
        <View style={[styles.phaseBadge, { borderColor: loopz.phase === 'playing' ? colors.primary : colors.border, backgroundColor: loopz.phase === 'playing' ? `${colors.primary}12` : colors.background }]}>
          <View style={[styles.phaseDot, { backgroundColor: loopz.phase === 'playing' ? colors.primary : loopz.phase === 'recording' || loopz.phase === 'overdubbing' ? colors.destructive : colors.mutedForeground }]} />
          <Text style={[styles.phaseText, { color: loopz.phase === 'playing' ? colors.primary : colors.mutedForeground }]}>{loopz.phase.toUpperCase()}</Text>
        </View>
      </View>

      <View style={[styles.arrangement, wide && styles.wideArrangement]}>
        <View style={[styles.ringPane, wide && { width: ringSize + 32 }]}>
          <View style={[styles.ringFrame, { borderColor: colors.border, backgroundColor: colors.background }]}>
          <LoopzRingBoard
            tracks={loopz.layers}
            progress={loopz.progress}
            size={ringSize}
            selectedId={selectedLayerId}
            onSelect={onSelectLayer}
            onOffset={(id, offsetPct) => loopz.updateLayer(id, { offsetPct })}
          />
          </View>
          {!loopz.isHydrated ? <StatusMessage>Restoring offline audio layers…</StatusMessage> : null}
        </View>
        {selectedLayer ? (
          <View style={[styles.selectedLayer, wide && styles.wideSelectedLayer, { borderColor: colors.border, backgroundColor: colors.background }]}>
            <View style={styles.selectedCopy}>
              <Text style={[styles.selectedEyebrow, { color: colors.mutedForeground }]}>SELECTED LAYER · {String(selectedIndex + 1).padStart(2, '0')}</Text>
              <Text numberOfLines={1} style={[styles.selectedName, { color: colors.foreground }]}>{selectedLayer.name}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={previewingSelected ? `Stop ${selectedLayer.name} preview` : `Preview ${selectedLayer.name}`}
              accessibilityState={{ selected: previewingSelected, disabled: previewDisabled }}
              disabled={previewDisabled}
              onPress={() => previewingSelected ? void loopz.stop() : void loopz.playLayer(selectedLayer.id)}
              style={[styles.iconAction, { borderColor: previewingSelected ? colors.primary : colors.border, backgroundColor: previewingSelected ? `${colors.primary}16` : colors.card, opacity: previewDisabled ? 0.45 : 1 }]}
              testID="loopz-selected-layer-preview"
            >
              <Ionicons name={previewingSelected ? 'pause' : 'play'} size={17} color={previewingSelected ? colors.primary : colors.secondary} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${selectedLayer.name} layer controls`}
              onPress={() => onOpenLayerEditor(selectedLayer.id)}
              style={[styles.editAction, { borderColor: colors.border, backgroundColor: colors.card }]}
              testID="loopz-selected-layer-edit"
            >
              <Ionicons name="options-outline" size={15} color={colors.secondary} />
              <Text style={[styles.editActionText, { color: colors.foreground }]}>EDIT</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
      {loopz.error ? <StatusMessage tone="error">{loopz.error}</StatusMessage> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  console: { flex: 1, minHeight: 0, borderWidth: 1, borderRadius: 16, padding: 12, gap: 8, overflow: 'hidden' },
  wideConsole: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, gap: 14 },
  consoleHeading: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  wideHeading: { flexGrow: 0, flexShrink: 0, width: 154 },
  phaseBadge: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderRadius: 18, paddingHorizontal: 11 },
  phaseDot: { width: 6, height: 6, borderRadius: 3 },
  phaseText: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.8 },
  arrangement: { flex: 1, minHeight: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 },
  wideArrangement: { flex: 1, minWidth: 0, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 },
  ringPane: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  ringFrame: { borderWidth: 1, borderRadius: 999, padding: 5 },
  selectedLayer: { width: '100%', maxWidth: 440, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, padding: 6 },
  wideSelectedLayer: { maxWidth: 360 },
  selectedCopy: { flex: 1, minWidth: 0, gap: 3, paddingHorizontal: 5 },
  selectedEyebrow: { fontFamily: 'Inter_600SemiBold', fontSize: 7, letterSpacing: 0.8 },
  selectedName: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  iconAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 8 },
  editAction: { minWidth: 66, height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8 },
  editActionText: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.5 },
  emptyTracks: { maxWidth: 320, fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, textAlign: 'center', paddingVertical: 4 },
});
