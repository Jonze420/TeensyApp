import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { StudioState } from '@/constants/studio';
import type { LoopzContextValue, LoopzLayer } from '@/contexts/LoopzContext';
import { LoopzRingBoard } from '@/components/LoopzRingBoard';
import { StatusMessage } from '@/components/StudioUI';
import { LoopzSlider } from '@/components/LoopzSlider';
import { LOOPZ_MAX_LAYERS } from '@/lib/loopz-project';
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

const BAR_CHOICES = [1, 2, 4, 8, 16] as const;

export function LoopzSessionConsole({
  state,
  update,
  loopz,
  selectedLayerId,
  onSelectLayer,
  onOpenSession,
  sessionOpen,
  onOpenLayerEditor,
}: Props) {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const wide = width >= 600 || width > height;
  const ringSize = wide
    ? Math.min(240, Math.max(180, Math.min(width * 0.3, height * 0.54)))
    : Math.min(248, Math.max(180, width - 145));
  const recording = loopz.phase === 'recording' || loopz.phase === 'overdubbing';
  const controlsDisabled = loopz.isBusy || recording;
  const bpm = state.loopzSync ? state.bpm : state.loopzBpm;
  const updateTempo = (value: number) => update(state.loopzSync ? { bpm: value } : { loopzBpm: value });
  const toggleTempoSync = () => update({
    loopzSync: !state.loopzSync,
    ...(!state.loopzSync ? { loopzBpm: state.bpm } : {}),
  });

  return (
    <View style={[styles.console, { borderColor: colors.border, backgroundColor: colors.card }]}>
      <View style={styles.consoleHeading}>
        <View style={styles.headingCopy}>
          <Text style={[styles.eyebrow, { color: colors.mutedForeground }]}>LOCAL SESSION · .420 PROJECT</Text>
          <Text accessibilityRole="header" style={[styles.consoleTitle, { color: colors.foreground }]}>LOOPZ layers</Text>
        </View>
        <View style={styles.headingActions}>
          <Text style={[styles.trackCount, { color: colors.mutedForeground }]}>{loopz.layers.length} / {LOOPZ_MAX_LAYERS} TRACKS</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open LOOPZ session controls"
            accessibilityState={{ expanded: sessionOpen }}
            onPress={onOpenSession}
            style={({ pressed }) => [
              styles.sessionButton,
              { borderColor: sessionOpen ? colors.secondary : colors.border, backgroundColor: sessionOpen ? `${colors.secondary}16` : colors.background, opacity: pressed ? 0.72 : 1 },
            ]}
            testID="loopz-open-session"
          >
            <Ionicons name="options-outline" size={14} color={colors.secondary} />
            <Text style={[styles.sessionButtonText, { color: colors.foreground }]}>SESSION</Text>
          </Pressable>
        </View>
      </View>

      <View style={[styles.controlPanel, { borderColor: colors.border, backgroundColor: colors.background }]}>
        <View style={styles.settingsRow}>
          <View style={styles.tempoGroup}>
            <LoopzSlider
              label={state.loopzSync ? 'Tempo · synced' : 'Tempo'}
              value={bpm}
              min={40}
              max={240}
              step={1}
              formatValue={(value) => `${Math.round(value)} BPM`}
              accessibilityLabel={state.loopzSync ? 'Loop tempo, synchronized with studio tempo' : 'Loop tempo'}
              onChange={updateTempo}
              testID="loopz-tempo-slider"
              accentColor={colors.destructive}
              disabled={controlsDisabled}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={state.loopzSync ? 'Disable tempo sync' : 'Synchronize tempo with the studio'}
              accessibilityState={{ selected: state.loopzSync, disabled: controlsDisabled }}
              disabled={controlsDisabled}
              onPress={toggleTempoSync}
              style={[styles.syncToggle, { borderColor: state.loopzSync ? colors.secondary : colors.border, opacity: controlsDisabled ? 0.45 : 1 }]}
              testID="loopz-tempo-sync"
            >
              <Ionicons name="sync-outline" size={13} color={state.loopzSync ? colors.secondary : colors.mutedForeground} />
              <Text style={[styles.syncToggleText, { color: state.loopzSync ? colors.secondary : colors.mutedForeground }]}>
                {state.loopzSync ? 'SYNCED' : 'SYNC'}
              </Text>
            </Pressable>
          </View>

          <View style={[styles.barsGroup, !wide && styles.barsGroupStacked]}>
            <Text style={[styles.controlLabel, { color: colors.mutedForeground }]}>BARS</Text>
            <View style={styles.barChoices}>
              {BAR_CHOICES.map((bars) => {
                const selected = state.loopzBars === bars;
                return (
                  <Pressable
                    key={bars}
                    accessibilityRole="button"
                    accessibilityLabel={`${bars} ${bars === 1 ? 'bar' : 'bars'}`}
                    accessibilityState={{ selected, disabled: controlsDisabled }}
                    disabled={controlsDisabled}
                    onPress={() => update({ loopzBars: bars })}
                    style={({ pressed }) => [
                      styles.barChoice,
                      {
                        borderColor: selected ? colors.destructive : colors.border,
                        backgroundColor: selected ? `${colors.destructive}24` : colors.card,
                        opacity: controlsDisabled ? 0.45 : pressed ? 0.72 : 1,
                      },
                    ]}
                    testID={`loopz-bars-${bars}`}
                  >
                    <Text style={[styles.barChoiceText, { color: selected ? colors.destructive : colors.mutedForeground }]}>{bars}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={state.loopzClickEnabled ? 'Turn click off' : 'Turn click on'}
            accessibilityState={{ selected: state.loopzClickEnabled, disabled: controlsDisabled }}
            disabled={controlsDisabled}
            onPress={() => update({ loopzClickEnabled: !state.loopzClickEnabled })}
            style={({ pressed }) => [
              styles.clickToggle,
              {
                borderColor: state.loopzClickEnabled ? colors.secondary : colors.border,
                backgroundColor: state.loopzClickEnabled ? `${colors.secondary}20` : colors.card,
                opacity: controlsDisabled ? 0.45 : pressed ? 0.72 : 1,
              },
            ]}
            testID="loopz-click-toggle"
          >
            <Ionicons name="volume-high-outline" size={14} color={state.loopzClickEnabled ? colors.secondary : colors.mutedForeground} />
            <Text style={[styles.clickToggleText, { color: state.loopzClickEnabled ? colors.secondary : colors.mutedForeground }]}>
              CLICK {state.loopzClickEnabled ? 'ON' : 'OFF'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.transportRow}>
          <ConsoleAction
            label={recording ? 'RECORDING' : 'RECORD'}
            icon="radio-button-on-outline"
            color={colors.destructive}
            active={loopz.phase === 'recording'}
            disabled={controlsDisabled || loopz.phase === 'playing' || loopz.layers.length >= LOOPZ_MAX_LAYERS || !loopz.isHydrated}
            onPress={() => { void loopz.recordLayer(); }}
            testID="loopz-record"
          />
          <ConsoleAction
            label={loopz.phase === 'overdubbing' ? 'OVERDUBBING' : 'OVERDUB'}
            icon="layers-outline"
            color={colors.secondary}
            active={loopz.phase === 'overdubbing'}
            disabled={controlsDisabled || loopz.phase !== 'playing' || loopz.layers.length === 0}
            onPress={() => { void loopz.recordLayer(); }}
            testID="loopz-overdub"
          />
          <ConsoleAction
            label={loopz.phase === 'playing' ? 'PLAYING' : 'PLAY'}
            icon={loopz.phase === 'playing' ? 'pause' : 'play'}
            color={colors.primary}
            active={loopz.phase === 'playing'}
            disabled={controlsDisabled || loopz.layers.length === 0 || loopz.phase === 'playing'}
            onPress={() => { void loopz.play(); }}
            testID="loopz-play"
          />
          <ConsoleAction
            label="STOP"
            icon="stop"
            color={colors.destructive}
            active={false}
            disabled={loopz.phase === 'standby' && !loopz.isBusy}
            onPress={() => { void loopz.stop(); }}
            testID="loopz-stop"
          />
        </View>
        {loopz.error ? <StatusMessage tone="error">{loopz.error}</StatusMessage> : null}
      </View>

      <View style={[styles.arrangement, wide && styles.wideArrangement]}>
        <View style={[styles.ringPane, wide && { width: ringSize + 28 }]}>
          <LoopzRingBoard
            tracks={loopz.layers}
            progress={loopz.progress}
            size={ringSize}
            selectedId={selectedLayerId}
            onSelect={onSelectLayer}
            onOffset={(id, offsetPct) => loopz.updateLayer(id, { offsetPct })}
          />
          {!loopz.isHydrated ? <StatusMessage>Restoring offline audio layers…</StatusMessage> : null}
        </View>
        <View style={styles.trackList}>
          {loopz.layers.map((layer, index) => (
            <TrackRow
              key={layer.id}
              index={index}
              layer={layer}
              loopz={loopz}
              selected={layer.id === selectedLayerId}
              onSelect={() => onSelectLayer(layer.id)}
              onOpenEditor={() => onOpenLayerEditor(layer.id)}
            />
          ))}
          {loopz.layers.length === 0 ? (
            <Text style={[styles.emptyTracks, { color: colors.mutedForeground }]}>Record a take to add your first layer.</Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a new LOOPZ layer by recording"
            accessibilityState={{ disabled: controlsDisabled || loopz.layers.length >= LOOPZ_MAX_LAYERS || loopz.phase === 'playing' }}
            disabled={controlsDisabled || loopz.layers.length >= LOOPZ_MAX_LAYERS || loopz.phase === 'playing' || !loopz.isHydrated}
            onPress={() => { void loopz.recordLayer(); }}
            style={({ pressed }) => [
              styles.addLayerButton,
              { borderColor: colors.border, backgroundColor: colors.background, opacity: controlsDisabled || loopz.layers.length >= LOOPZ_MAX_LAYERS || loopz.phase === 'playing' ? 0.45 : pressed ? 0.72 : 1 },
            ]}
            testID="loopz-add-layer"
          >
            <Ionicons name="add" size={17} color={colors.secondary} />
            <Text style={[styles.addLayerText, { color: colors.foreground }]}>ADD LAYER</Text>
            <Text style={[styles.slotsText, { color: colors.mutedForeground }]}>{LOOPZ_MAX_LAYERS - loopz.layers.length} SLOTS FREE</Text>
          </Pressable>
          <Text style={[styles.storageNote, { color: colors.mutedForeground }]}>
            Audio stays on this device until you save a StompFlow `.420` project.
          </Text>
        </View>
      </View>
    </View>
  );
}

function TrackRow({
  index,
  layer,
  loopz,
  selected,
  onSelect,
  onOpenEditor,
}: {
  index: number;
  layer: LoopzLayer;
  loopz: LoopzContextValue;
  selected: boolean;
  onSelect: () => void;
  onOpenEditor: () => void;
}) {
  const colors = useColors();
  const soloPlaying = loopz.phase === 'playing' && loopz.playingLayerId === layer.id;
  const sessionPlaying = loopz.phase === 'playing' && loopz.playingLayerId === null;
  const isPlaying = soloPlaying || sessionPlaying;
  const stateLabel = layer.muted ? 'MUTED' : isPlaying ? 'PLAYING' : 'READY';
  const duration = `0:${(layer.durationMs / 1000).toFixed(1).padStart(4, '0')}`;

  const togglePlayback = () => {
    if (soloPlaying) void loopz.stop();
    else void loopz.playLayer(layer.id);
  };

  return (
    <View style={[
      styles.trackRow,
      {
        borderColor: selected || soloPlaying ? colors.secondary : colors.border,
        backgroundColor: selected ? `${colors.secondary}10` : colors.background,
      },
    ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={soloPlaying ? `Stop ${layer.name} preview` : `Preview ${layer.name}`}
        accessibilityState={{ selected: soloPlaying, disabled: loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing' }}
        disabled={loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing'}
        onPress={togglePlayback}
        style={({ pressed }) => [
          styles.trackPlayButton,
          { borderColor: soloPlaying ? colors.primary : colors.border, backgroundColor: soloPlaying ? `${colors.primary}20` : colors.card, opacity: loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing' ? 0.42 : pressed ? 0.72 : 1 },
        ]}
        testID={`loopz-track-${index}-play`}
      >
        <Ionicons name={soloPlaying ? 'pause' : 'play'} size={14} color={soloPlaying ? colors.primary : colors.secondary} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${selected ? 'Selected' : 'Select'} ${layer.name}`}
        accessibilityState={{ selected }}
        onPress={onSelect}
        style={styles.trackCopy}
        testID={`loopz-track-${index}-select`}
      >
        <Text numberOfLines={1} style={[styles.trackName, { color: colors.foreground }]}>{layer.name}</Text>
        <Text style={[styles.trackMeta, { color: colors.mutedForeground }]}>{duration} · {stateLabel}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={layer.muted ? `Unmute ${layer.name}` : `Mute ${layer.name}`}
        accessibilityState={{ selected: layer.muted }}
        onPress={() => loopz.updateLayer(layer.id, { muted: !layer.muted })}
        style={[styles.trackMuteButton, { borderColor: layer.muted ? colors.primary : colors.border, backgroundColor: layer.muted ? `${colors.primary}18` : colors.card }]}
        testID={`loopz-track-${index}-mute`}
      >
        <Text style={[styles.trackMuteText, { color: layer.muted ? colors.primary : colors.secondary }]}>M</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open editing menu for ${layer.name}`}
        onPress={onOpenEditor}
        style={[styles.trackMenuButton, { borderColor: colors.border, backgroundColor: colors.card }]}
        testID={`loopz-track-${index}-menu`}
      >
        <Ionicons name="ellipsis-horizontal" size={17} color={colors.secondary} />
      </Pressable>
    </View>
  );
}

function ConsoleAction({
  label,
  icon,
  color,
  active,
  disabled,
  onPress,
  testID,
}: {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  color: string;
  active: boolean;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.consoleAction,
        {
          borderColor: active ? color : `${color}66`,
          backgroundColor: active ? `${color}26` : `${color}0D`,
          opacity: disabled ? 0.42 : pressed ? 0.72 : 1,
        },
      ]}
      testID={testID}
    >
      <Ionicons name={icon} size={13} color={color} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={[styles.consoleActionText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  console: { borderWidth: 1, borderRadius: 12, padding: 11, gap: 10 },
  consoleHeading: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9 },
  headingCopy: { flex: 1, minWidth: 0, gap: 3 },
  eyebrow: { fontFamily: 'Inter_600SemiBold', fontSize: 8, letterSpacing: 1.1 },
  consoleTitle: { fontFamily: 'Inter_700Bold', fontSize: 14, letterSpacing: -0.2 },
  headingActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 7 },
  trackCount: { fontFamily: 'Inter_600SemiBold', fontSize: 8, letterSpacing: 0.8 },
  sessionButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 7, paddingHorizontal: 9 },
  sessionButtonText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.4 },
  controlPanel: { borderWidth: 1, borderRadius: 9, padding: 8, gap: 7 },
  settingsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 8 },
  tempoGroup: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, flexBasis: '40%', flexGrow: 1, minWidth: 180 },
  syncToggle: { minWidth: 64, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderRadius: 6, paddingHorizontal: 6 },
  syncToggleText: { fontFamily: 'Inter_700Bold', fontSize: 7, letterSpacing: 0.5 },
  barsGroup: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44 },
  barsGroupStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 4 },
  controlLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.8 },
  barChoices: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  barChoice: { width: 36, height: 40, borderWidth: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  barChoiceText: { fontFamily: 'Inter_700Bold', fontSize: 10 },
  clickToggle: { minWidth: 92, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderRadius: 6, paddingHorizontal: 8 },
  clickToggleText: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.35 },
  transportRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  consoleAction: { minHeight: 44, flexBasis: 68, flexGrow: 1, minWidth: 66, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderRadius: 6, paddingHorizontal: 4 },
  consoleActionText: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.4 },
  arrangement: { flexDirection: 'column', gap: 8 },
  wideArrangement: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ringPane: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  trackList: { flex: 1, minWidth: 0, gap: 6 },
  trackRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 7, padding: 5 },
  trackPlayButton: { width: 44, height: 44, borderWidth: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  trackCopy: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 3, paddingHorizontal: 2 },
  trackName: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  trackMeta: { fontFamily: 'Inter_500Medium', fontSize: 9, letterSpacing: 0.3 },
  trackMuteButton: { width: 44, height: 44, borderWidth: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  trackMuteText: { fontFamily: 'Inter_700Bold', fontSize: 10 },
  trackMenuButton: { width: 44, height: 44, borderWidth: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  emptyTracks: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16, paddingVertical: 4 },
  addLayerButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderStyle: 'dashed', borderRadius: 7, paddingHorizontal: 8 },
  addLayerText: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 0.4 },
  slotsText: { marginLeft: 'auto', fontFamily: 'Inter_600SemiBold', fontSize: 7, letterSpacing: 0.4 },
  storageNote: { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 13, marginTop: 2 },
});
