import React, { useMemo, useState } from 'react';
import { Alert, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { StudioState } from '@/constants/studio';
import type { LoopzContextValue, LoopzLayer } from '@/contexts/LoopzContext';
import { ActionButton, StatusMessage, Stepper, Tag } from '@/components/StudioUI';
import { useColors } from '@/hooks/useColors';

type Props = {
  state: StudioState;
  update: (partial: Partial<StudioState>) => void;
  loopz: LoopzContextValue;
  landscape: boolean;
  onOpenProjects: () => void;
  onEmergencyStop: () => void;
};

const MODULES = [
  { id: 'session', label: 'SESSION', title: 'Session & clock' },
  { id: 'layers', label: 'LAYERS', title: 'Layer mixer' },
  { id: 'files', label: '.420 FILES', title: 'Project files' },
] as const;

export function LoopzDrawer({ state, update, loopz, landscape, onOpenProjects, onEmergencyStop }: Props) {
  const colors = useColors();
  const { height: windowHeight } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const [activeModule, setActiveModule] = useState<(typeof MODULES)[number]['id']>('session');
  const drawerHeight = expanded
    ? Math.min(480, Math.round(windowHeight * (windowHeight < 600 ? 0.7 : 0.58)))
    : 194;
  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
    onPanResponderRelease: (_event, gesture) => {
      if (gesture.dy < -34) setExpanded(true);
      if (gesture.dy > 34) setExpanded(false);
    },
  }), []);
  const module = MODULES.find((item) => item.id === activeModule) ?? MODULES[0];

  return (
    <View style={[styles.drawer, landscape && styles.landscapeDrawer, { height: drawerHeight, borderColor: colors.border, backgroundColor: colors.card }]}>
      <View {...panResponder.panHandlers}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Collapse LOOPZ module drawer' : 'Expand LOOPZ module drawer'}
          accessibilityState={{ expanded }}
          onPress={() => setExpanded((value) => !value)}
          style={styles.handleArea}
          testID="loopz-drawer-handle"
        >
          <View style={[styles.handle, { backgroundColor: colors.mutedForeground }]} />
          <View style={styles.drawerHeading}>
            <Text style={[styles.drawerTitle, { color: colors.foreground }]}>{module.title}</Text>
            <Text style={[styles.drawerHint, { color: colors.mutedForeground }]}>{expanded ? 'DRAG DOWN TO COLLAPSE' : 'PULL UP FOR MORE CONTROLS'}</Text>
          </View>
          <Ionicons name={expanded ? 'chevron-down' : 'chevron-up'} size={18} color={colors.secondary} />
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.moduleTabs}>
        {MODULES.map((item) => {
          const selected = item.id === activeModule;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setActiveModule(item.id)}
              testID={`loopz-module-${item.id}`}
              style={[styles.moduleTab, { borderColor: selected ? colors.secondary : colors.border, backgroundColor: selected ? `${colors.secondary}16` : colors.background }]}
            >
              <Text style={[styles.moduleTabText, { color: selected ? colors.secondary : colors.mutedForeground }]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <ScrollView style={styles.moduleBody} contentContainerStyle={styles.moduleBodyContent} showsVerticalScrollIndicator={expanded}>
        {activeModule === 'session' ? (
          <>
            <View style={styles.controlsRow}>
              <Stepper
                label={state.loopzSync ? 'Tempo · synced' : 'Tempo'}
                value={state.loopzSync ? state.bpm : state.loopzBpm}
                min={40}
                max={240}
                step={1}
                suffix=" BPM"
                disabled={loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing'}
                onChange={(value) => update(state.loopzSync ? { bpm: value } : { loopzBpm: value })}
                testID="loopz-bpm"
              />
              <Stepper label="Bars" value={state.loopzBars} min={1} max={16} step={1} disabled={loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing'} onChange={(loopzBars) => update({ loopzBars })} testID="loopz-bars" />
            </View>
            <View style={styles.buttonRow}>
              <ActionButton
                label={state.loopzSync ? 'TEMPO SYNC ON' : 'TEMPO SYNC OFF'}
                secondary={state.loopzSync}
                compact
                disabled={loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing'}
                onPress={() => update({ loopzSync: !state.loopzSync, ...(!state.loopzSync ? { loopzBpm: state.bpm } : {}) })}
                testID="loopz-tempo-sync"
              />
              <ActionButton
                label={state.loopzClickEnabled ? 'CLICK ON' : 'CLICK OFF'}
                secondary={state.loopzClickEnabled}
                compact
                disabled={loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing'}
                onPress={() => update({ loopzClickEnabled: !state.loopzClickEnabled })}
                testID="loopz-click-toggle"
              />
            </View>
            <View style={styles.buttonRow}>
              <ActionButton
                label={loopz.phase === 'recording' ? 'RECORDING…' : loopz.phase === 'overdubbing' ? 'OVERDUBBING…' : loopz.layers.length ? 'OVERDUB' : 'RECORD'}
                icon={<Ionicons name="radio-button-on" size={14} color={colors.primary} />}
                disabled={loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing' || loopz.layers.length >= 8}
                onPress={() => { void loopz.recordLayer(); }}
                testID="loopz-record"
              />
              <ActionButton
                label={loopz.phase === 'playing' ? 'PLAYING' : 'PLAY'}
                icon={<Ionicons name="play" size={14} color={colors.secondary} />}
                secondary
                disabled={loopz.layers.length === 0 || loopz.phase === 'playing' || loopz.phase === 'recording' || loopz.phase === 'overdubbing' || loopz.isBusy}
                onPress={() => { void loopz.play(); }}
                testID="loopz-play"
              />
              <ActionButton
                label="STOP"
                icon={<Ionicons name="stop" size={14} color={colors.destructive} />}
                destructive
                onPress={() => { void loopz.stop(); }}
                testID="loopz-stop"
              />
            </View>
            <View style={styles.buttonRow}>
              <ActionButton
                label="EMERGENCY STOP"
                icon={<Ionicons name="warning-outline" size={14} color={colors.destructive} />}
                destructive
                compact
                onPress={onEmergencyStop}
                testID="loopz-emergency-stop"
              />
              <Tag tone={loopz.phase === 'playing' ? 'secondary' : 'muted'}>{loopz.phase.toUpperCase()}</Tag>
              <Text style={[styles.progressText, { color: colors.mutedForeground }]}>{Math.round(loopz.progress * 100)}%</Text>
            </View>
            {loopz.error ? <StatusMessage tone="error">{loopz.error}</StatusMessage> : null}
          </>
        ) : activeModule === 'layers' ? (
          loopz.layers.length ? loopz.layers.map((layer, index) => (
            <LayerControls
              key={layer.id}
              index={index}
              layer={layer}
              updateLayer={loopz.updateLayer}
              removeLayer={() => Alert.alert('Remove layer?', `Delete “${layer.name}” from this device?`, [
                { text: 'Keep', style: 'cancel' },
                { text: 'Remove', style: 'destructive', onPress: () => { void loopz.clearLayer(layer.id); } },
              ])}
            />
          )) : (
            <Text style={[styles.emptyCopy, { color: colors.mutedForeground }]}>Record your first layer to add mixer controls here.</Text>
          )
        ) : (
          <>
            <Text style={[styles.fileCopy, { color: colors.mutedForeground }]}>
              Export or open a StompFlow `.420` project. LOOPZ audio stays on this device until included in an exported project file.
            </Text>
            <ActionButton label="OPEN .420 PROJECTS" secondary onPress={onOpenProjects} testID="loopz-open-projects" />
          </>
        )}
      </ScrollView>
    </View>
  );
}

function LayerControls({
  index,
  layer,
  updateLayer,
  removeLayer,
}: {
  index: number;
  layer: LoopzLayer;
  updateLayer: (id: string, patch: Partial<LoopzLayer>) => void;
  removeLayer: () => void;
}) {
  const colors = useColors();
  return (
    <View style={[styles.layerCard, { borderColor: colors.border, backgroundColor: colors.background }]}>
      <View style={styles.layerHeading}>
        <Text style={[styles.layerName, { color: colors.foreground }]} numberOfLines={1}>{String(index + 1).padStart(2, '0')} · {layer.name}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Mute ${layer.name}`}
          accessibilityState={{ selected: layer.muted }}
          onPress={() => updateLayer(layer.id, { muted: !layer.muted })}
          style={[styles.smallAction, { borderColor: layer.muted ? colors.primary : colors.border }]}
          testID={`loopz-layer-${index}-mute`}
        >
          <Text style={[styles.smallActionText, { color: layer.muted ? colors.primary : colors.secondary }]}>{layer.muted ? 'MUTED' : 'MUTE'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${layer.name}`} onPress={removeLayer} style={styles.deleteAction}>
          <Ionicons name="trash-outline" size={17} color={colors.destructive} />
        </Pressable>
      </View>
      <View style={styles.layerControls}>
        <Stepper label="Volume" value={layer.volumePct} min={0} max={100} step={5} suffix="%" onChange={(volumePct) => updateLayer(layer.id, { volumePct })} testID={`loopz-layer-${index}-volume`} />
        <Stepper label="Filter" value={layer.filterHz} min={80} max={20_000} step={500} suffix=" Hz" onChange={(filterHz) => updateLayer(layer.id, { filterHz })} testID={`loopz-layer-${index}-filter`} />
        <Stepper label="Drive" value={layer.distortionPct} min={0} max={100} step={5} suffix="%" onChange={(distortionPct) => updateLayer(layer.id, { distortionPct })} testID={`loopz-layer-${index}-drive`} />
        <Stepper label="Fade In" value={layer.fadeInPct} min={0} max={100} step={5} suffix="%" onChange={(fadeInPct) => updateLayer(layer.id, { fadeInPct })} testID={`loopz-layer-${index}-fade-in`} />
        <Stepper label="Fade Out" value={layer.fadePct} min={0} max={100} step={5} suffix="%" onChange={(fadePct) => updateLayer(layer.id, { fadePct })} testID={`loopz-layer-${index}-fade-out`} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  drawer: { flexShrink: 0, borderWidth: 1, borderRadius: 14, overflow: 'hidden', marginTop: 3 },
  landscapeDrawer: { flex: 1, minWidth: 0, marginTop: 0 },
  handleArea: { minHeight: 42, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, gap: 10 },
  handle: { width: 30, height: 4, borderRadius: 2 },
  drawerHeading: { flex: 1 },
  drawerTitle: { fontFamily: 'Inter_700Bold', fontSize: 12, letterSpacing: 0.4 },
  drawerHint: { fontFamily: 'Inter_600SemiBold', fontSize: 8, letterSpacing: 0.8, marginTop: 2 },
  moduleTabs: { paddingHorizontal: 10, paddingVertical: 4, gap: 7, alignItems: 'center' },
  moduleTab: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 11, borderWidth: 1, borderRadius: 7 },
  moduleTabText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.8 },
  moduleBody: { flex: 1, minHeight: 0 },
  moduleBodyContent: { padding: 10, paddingTop: 2, gap: 8 },
  controlsRow: { flexDirection: 'row', gap: 8 },
  buttonRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  progressText: { marginLeft: 'auto', fontFamily: 'Inter_700Bold', fontSize: 10 },
  emptyCopy: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, paddingVertical: 8 },
  fileCopy: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginBottom: 4 },
  layerCard: { borderWidth: 1, borderRadius: 9, padding: 9, gap: 5 },
  layerHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  layerName: { flex: 1, fontFamily: 'Inter_700Bold', fontSize: 11 },
  smallAction: { minHeight: 32, minWidth: 52, borderWidth: 1, borderRadius: 7, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 },
  smallActionText: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.5 },
  deleteAction: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  layerControls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
