import React, { useMemo, useState } from 'react';
import { Alert, Keyboard, PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { StudioState } from '@/constants/studio';
import type { LoopzContextValue, LoopzLayer } from '@/contexts/LoopzContext';
import { ActionButton, StatusMessage, Tag } from '@/components/StudioUI';
import { LoopzSlider } from '@/components/LoopzSlider';
import { useColors } from '@/hooks/useColors';
import { LOOPZ_MAX_LAYERS } from '@/lib/loopz-project';

type Props = {
  state: StudioState;
  update: (partial: Partial<StudioState>) => void;
  loopz: LoopzContextValue;
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onOpenProjects: () => void;
  onEmergencyStop: () => void;
};

const MODULES = [
  { id: 'session', label: 'SESSION', title: 'Session & clock' },
  { id: 'layers', label: 'LAYERS', title: 'Layer mixer' },
  { id: 'files', label: '.420 FILES', title: 'Project files' },
] as const;
type ModuleId = (typeof MODULES)[number]['id'];
const BAR_CHOICES = [1, 2, 4, 8, 16] as const;

export function LoopzDrawer({
  state,
  update,
  loopz,
  selectedLayerId,
  onSelectLayer,
  onOpenProjects,
  onEmergencyStop,
  expanded,
  onExpandedChange,
  activeModule,
  onActiveModuleChange,
  openLayerMenuId,
  onOpenLayerMenuId,
}: Props & {
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  activeModule: ModuleId;
  onActiveModuleChange: (module: ModuleId) => void;
  openLayerMenuId: string | null;
  onOpenLayerMenuId: (id: string | null) => void;
}) {
  const colors = useColors();
  const { height: windowHeight } = useWindowDimensions();
  const [moduleBodyHeight, setModuleBodyHeight] = useState(0);
  const maxExpandedHeight = Math.min(500, Math.round(windowHeight * (windowHeight < 600 ? 0.68 : 0.52)));
  const moduleTabsHeight = 50;
  const contentHeight = 48 + moduleTabsHeight + moduleBodyHeight + 2;
  const drawerHeight = expanded
    ? Math.min(maxExpandedHeight, Math.max(160, contentHeight))
    : 52;
  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
    onPanResponderRelease: (_event, gesture) => {
      if (gesture.dy < -34) onExpandedChange(true);
      if (gesture.dy > 34) onExpandedChange(false);
    },
  }), [onExpandedChange]);
  const module = MODULES.find((item) => item.id === activeModule) ?? MODULES[0];

  return (
    <View style={[styles.drawer, { height: drawerHeight, borderColor: colors.border, backgroundColor: colors.card }]}>
      <View {...panResponder.panHandlers}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Collapse LOOPZ module drawer' : 'Expand LOOPZ module drawer'}
          accessibilityState={{ expanded }}
          onPress={() => onExpandedChange(!expanded)}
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
      {expanded ? (
        <>
          <View accessibilityRole="tablist" style={[styles.moduleTabs, { borderBottomColor: colors.border }]}>
            {MODULES.map((item) => {
              const selected = item.id === activeModule;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="tab"
                  accessibilityLabel={item.id === 'files' ? 'Project files module' : `${item.title} module`}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setModuleBodyHeight(0);
                    onActiveModuleChange(item.id);
                  }}
                  testID={`loopz-module-${item.id}`}
                  style={[styles.moduleTab, { borderColor: selected ? colors.secondary : colors.border, backgroundColor: selected ? `${colors.secondary}16` : colors.background }]}
                >
                  <Text style={[styles.moduleTabText, { color: selected ? colors.secondary : colors.mutedForeground }]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <ScrollView
            key={activeModule}
            style={styles.moduleBody}
            contentContainerStyle={styles.moduleBodyContent}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            onContentSizeChange={(_width, height) => {
              setModuleBodyHeight((current) => current === height ? current : height);
            }}
          >
        {activeModule === 'session' ? (
          <>
            <View style={[styles.clockPanel, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <View style={styles.clockHeading}>
                <Text style={[styles.sectionEyebrow, { color: colors.mutedForeground }]}>CLOCK / LOOP LENGTH</Text>
                <Tag tone={state.loopzSync ? 'secondary' : 'muted'}>{state.loopzSync ? 'SYNCED' : 'FREE'}</Tag>
              </View>
              <View style={styles.clockRow}>
                <View style={styles.tempoControl}>
                  <LoopzSlider
                    label={state.loopzSync ? 'Studio tempo' : 'Loop tempo'}
                    value={state.loopzSync ? state.bpm : state.loopzBpm}
                    min={40}
                    max={240}
                    step={1}
                    formatValue={(value) => `${Math.round(value)} BPM`}
                    accessibilityLabel={state.loopzSync ? 'Loop tempo synchronized with studio tempo' : 'Loop tempo'}
                    onChange={(value) => update(state.loopzSync ? { bpm: value } : { loopzBpm: value })}
                    testID="loopz-tempo-slider"
                    disabled={loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing'}
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={state.loopzSync ? 'Disable tempo sync' : 'Synchronize tempo with the studio'}
                  accessibilityState={{ selected: state.loopzSync, disabled: loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing' }}
                  disabled={loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing'}
                  onPress={() => update({ loopzSync: !state.loopzSync, ...(!state.loopzSync ? { loopzBpm: state.bpm } : {}) })}
                  style={[styles.syncButton, { borderColor: state.loopzSync ? colors.secondary : colors.border, backgroundColor: state.loopzSync ? `${colors.secondary}16` : colors.card }]}
                  testID="loopz-tempo-sync"
                >
                  <Ionicons name="sync-outline" size={15} color={state.loopzSync ? colors.secondary : colors.mutedForeground} />
                  <Text style={[styles.syncButtonText, { color: state.loopzSync ? colors.secondary : colors.mutedForeground }]}>SYNC</Text>
                </Pressable>
              </View>
              <View style={styles.clockSettings}>
                <View style={styles.barsControl}>
                  <Text style={[styles.sectionEyebrow, { color: colors.mutedForeground }]}>BARS</Text>
                  <View style={styles.barChoices}>
                    {BAR_CHOICES.map((bars) => {
                      const selected = state.loopzBars === bars;
                      return (
                        <Pressable
                          key={bars}
                          accessibilityRole="button"
                          accessibilityLabel={`${bars} ${bars === 1 ? 'bar' : 'bars'}`}
                          accessibilityState={{ selected, disabled: loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing' }}
                          disabled={loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing'}
                          onPress={() => update({ loopzBars: bars })}
                          style={[styles.barChoice, { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? `${colors.primary}18` : colors.card }]}
                          testID={`loopz-bars-${bars}`}
                        >
                          <Text style={[styles.barChoiceText, { color: selected ? colors.primary : colors.mutedForeground }]}>{bars}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={state.loopzClickEnabled ? 'Turn click off' : 'Turn click on'}
                  accessibilityState={{ selected: state.loopzClickEnabled, disabled: loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing' }}
                  disabled={loopz.isBusy || loopz.phase === 'recording' || loopz.phase === 'overdubbing'}
                  onPress={() => update({ loopzClickEnabled: !state.loopzClickEnabled })}
                  style={[styles.clickButton, { borderColor: state.loopzClickEnabled ? colors.secondary : colors.border, backgroundColor: state.loopzClickEnabled ? `${colors.secondary}16` : colors.card }]}
                  testID="loopz-click-toggle"
                >
                  <Ionicons name="volume-high-outline" size={15} color={state.loopzClickEnabled ? colors.secondary : colors.mutedForeground} />
                  <Text style={[styles.clickButtonText, { color: state.loopzClickEnabled ? colors.secondary : colors.mutedForeground }]}>CLICK {state.loopzClickEnabled ? 'ON' : 'OFF'}</Text>
                </Pressable>
              </View>
            </View>
            <View style={styles.transportHeader}>
              <Text style={[styles.sectionEyebrow, { color: colors.mutedForeground }]}>SESSION TRANSPORT</Text>
              <View style={styles.playbackStatus}>
                <Text style={[styles.progressText, { color: colors.secondary }]}>{Math.round(loopz.progress * 100)}%</Text>
                <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                  <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${Math.round(loopz.progress * 100)}%` }]} />
                </View>
              </View>
            </View>
            <View style={styles.transportRow}>
              <TransportControl
                label={loopz.phase === 'recording' ? 'RECORDING' : 'RECORD'}
                icon="radio-button-on-outline"
                color={colors.destructive}
                active={loopz.phase === 'recording'}
                disabled={loopz.isBusy || loopz.phase === 'overdubbing' || loopz.phase === 'playing' || loopz.layers.length >= LOOPZ_MAX_LAYERS || !loopz.isHydrated}
                onPress={() => { void loopz.recordLayer(); }}
                testID="loopz-record"
              />
              <TransportControl
                label={loopz.phase === 'overdubbing' ? 'OVERDUBBING' : 'OVERDUB'}
                icon="layers-outline"
                color={colors.secondary}
                active={loopz.phase === 'overdubbing'}
                disabled={loopz.isBusy || loopz.phase !== 'playing' || loopz.layers.length === 0}
                onPress={() => { void loopz.recordLayer(); }}
                testID="loopz-overdub"
              />
              <TransportControl
                label={loopz.phase === 'playing' ? 'PLAYING' : 'PLAY'}
                icon="play"
                color={colors.primary}
                active={loopz.phase === 'playing'}
                disabled={loopz.isBusy || loopz.layers.length === 0 || loopz.phase === 'playing'}
                onPress={() => { void loopz.play(); }}
                testID="loopz-play"
              />
              <TransportControl
                label="STOP"
                icon="stop"
                color={colors.destructive}
                active={false}
                disabled={loopz.phase === 'standby' && !loopz.isBusy}
                onPress={() => { void loopz.stop(); }}
                testID="loopz-stop"
              />
            </View>
            <ActionButton label="EMERGENCY STOP" icon={<Ionicons name="warning-outline" size={14} color={colors.destructive} />} destructive compact onPress={onEmergencyStop} testID="loopz-emergency-stop" />
            {loopz.error ? <StatusMessage tone="error">{loopz.error}</StatusMessage> : null}
          </>
        ) : activeModule === 'layers' ? (
          <>
            {loopz.error ? <StatusMessage tone="error">{loopz.error}</StatusMessage> : null}
            {loopz.layers.length ? loopz.layers.map((layer, index) => (
              <LayerControls
                key={layer.id}
                index={index}
                layer={layer}
                selected={layer.id === selectedLayerId}
                menuOpen={openLayerMenuId === layer.id}
                isBusy={loopz.isBusy}
                isRecording={loopz.phase === 'recording' || loopz.phase === 'overdubbing'}
                canDuplicate={loopz.layers.length < LOOPZ_MAX_LAYERS}
                isPlaying={loopz.phase === 'playing' && loopz.playingLayerId === layer.id}
                durationMs={loopz.durationSeconds * 1000}
                onSelect={() => onSelectLayer(layer.id)}
                onPreview={() => loopz.phase === 'playing' && loopz.playingLayerId === layer.id ? void loopz.stop() : void loopz.playLayer(layer.id)}
                onToggleMenu={() => onOpenLayerMenuId(openLayerMenuId === layer.id ? null : layer.id)}
                onCloseMenu={() => onOpenLayerMenuId(null)}
                onDuplicate={async () => {
                  onOpenLayerMenuId(null);
                  const duplicateId = await loopz.duplicateLayer(layer.id);
                  if (duplicateId) onSelectLayer(duplicateId);
                }}
                updateLayer={loopz.updateLayer}
                removeLayer={() => {
                  onOpenLayerMenuId(null);
                  Alert.alert('Remove layer?', `Delete “${layer.name}” from this device?`, [
                    { text: 'Keep', style: 'cancel' },
                    { text: 'Remove', style: 'destructive', onPress: () => { void loopz.clearLayer(layer.id); } },
                  ]);
                }}
              />
            )) : (
              <Text style={[styles.emptyCopy, { color: colors.mutedForeground }]}>Record your first layer to add mixer controls here.</Text>
            )}
          </>
        ) : (
          <>
            <Text style={[styles.fileCopy, { color: colors.mutedForeground }]}>
              Export or open a StompFlow `.420` project. LOOPZ audio stays on this device until included in an exported project file.
            </Text>
            <ActionButton label="OPEN .420 PROJECTS" secondary onPress={onOpenProjects} testID="loopz-open-projects" />
          </>
        )}
          </ScrollView>
        </>
      ) : null}
    </View>
  );
}

function TransportControl({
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
        styles.transportControl,
        {
          borderColor: active ? color : `${color}66`,
          backgroundColor: active ? `${color}20` : `${color}0A`,
          opacity: disabled ? 0.42 : pressed ? 0.72 : 1,
        },
      ]}
      testID={testID}
    >
      <Ionicons name={icon} size={14} color={color} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={[styles.transportControlText, { color }]}>{label}</Text>
    </Pressable>
  );
}

function LayerControls({
  index,
  layer,
  selected,
  menuOpen,
  isBusy,
  isRecording,
  canDuplicate,
  isPlaying,
  durationMs,
  onSelect,
  onPreview,
  onToggleMenu,
  onCloseMenu,
  onDuplicate,
  updateLayer,
  removeLayer,
}: {
  index: number;
  layer: LoopzLayer;
  selected: boolean;
  menuOpen: boolean;
  isBusy: boolean;
  isRecording: boolean;
  canDuplicate: boolean;
  isPlaying: boolean;
  durationMs: number;
  onSelect: () => void;
  onPreview: () => void;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onDuplicate: () => Promise<void>;
  updateLayer: (id: string, patch: Partial<LoopzLayer>) => void;
  removeLayer: () => void;
}) {
  const colors = useColors();
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState(layer.name);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [offsetOpen, setOffsetOpen] = useState(false);

  const beginRename = () => {
    setRenameDraft(layer.name);
    setRenameError(null);
    setRenameOpen(true);
    onSelect();
    onCloseMenu();
  };

  const saveRename = () => {
    const name = renameDraft.trim();
    if (!name) {
      setRenameError('Enter a name for this layer.');
      return;
    }
    updateLayer(layer.id, { name: name.slice(0, 48) });
    setRenameError(null);
    setRenameOpen(false);
    Keyboard.dismiss();
  };

  return (
    <View style={[styles.layerCard, { borderWidth: selected ? 2 : 1, borderColor: selected ? colors.primary : colors.border, backgroundColor: colors.background }]}>
      <View style={styles.layerHeading}>
        <Text style={[styles.layerName, { color: colors.foreground }]} numberOfLines={1}>{String(index + 1).padStart(2, '0')} · {layer.name}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? `Stop ${layer.name} preview` : `Preview ${layer.name}`}
          accessibilityState={{ selected: isPlaying, disabled: isBusy || isRecording }}
          disabled={isBusy || isRecording}
          onPress={onPreview}
          style={[styles.previewAction, { borderColor: isPlaying ? colors.primary : colors.border, backgroundColor: isPlaying ? `${colors.primary}16` : colors.card, opacity: isBusy || isRecording ? 0.45 : 1 }]}
          testID={`loopz-layer-${index}-preview`}
        >
          <Ionicons name={isPlaying ? 'pause' : 'play'} size={14} color={isPlaying ? colors.primary : colors.secondary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${selected ? 'Selected' : 'Select'} LOOPZ layer ${layer.name}`}
          accessibilityState={{ selected }}
          onPress={onSelect}
          style={[styles.selectAction, { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? `${colors.primary}18` : 'transparent' }]}
          testID={`loopz-layer-${index}-select`}
        >
          <Text style={[styles.smallActionText, { color: selected ? colors.primary : colors.secondary }]}>{selected ? 'EDITING' : 'EDIT'}</Text>
        </Pressable>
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Editing menu for ${layer.name}`}
          accessibilityState={{ expanded: menuOpen }}
          accessibilityActions={[{ name: 'activate', label: menuOpen ? 'Close editing menu' : 'Open editing menu' }]}
          onAccessibilityAction={onToggleMenu}
          onPress={onToggleMenu}
          disabled={isBusy}
          style={[styles.menuToggle, { borderColor: menuOpen ? colors.primary : colors.border, opacity: isBusy ? 0.5 : 1 }]}
          testID={`loopz-layer-${index}-menu`}
        >
          <Ionicons name="ellipsis-horizontal" size={19} color={menuOpen ? colors.primary : colors.secondary} />
        </Pressable>
      </View>
      {menuOpen ? (
        <View style={[styles.layerMenu, { borderColor: colors.border, backgroundColor: colors.card }]} accessibilityLabel={`${layer.name} editing actions`}>
          <LayerMenuAction label="RENAME" icon="create-outline" onPress={beginRename} testID={`loopz-layer-${index}-rename`} />
          <LayerMenuAction
            label="START OFFSET"
            icon="time-outline"
            onPress={() => {
              onSelect();
              setOffsetOpen(true);
              onCloseMenu();
            }}
            testID={`loopz-layer-${index}-offset-menu`}
          />
          <LayerMenuAction
            label="DUPLICATE"
            icon="copy-outline"
            disabled={isBusy || isRecording || !canDuplicate}
            onPress={() => { void onDuplicate(); }}
            testID={`loopz-layer-${index}-duplicate`}
          />
          <LayerMenuAction label="DELETE" icon="trash-outline" destructive onPress={removeLayer} testID={`loopz-layer-${index}-delete`} />
        </View>
      ) : null}
      {renameOpen ? (
        <View style={styles.renameSection}>
          <View style={styles.renameRow}>
            <TextInput
              accessibilityLabel={`Rename ${layer.name}`}
              autoCapitalize="words"
              autoCorrect={false}
              blurOnSubmit
              maxLength={48}
              onChangeText={(value) => {
                setRenameDraft(value);
                if (renameError) setRenameError(null);
              }}
              onSubmitEditing={saveRename}
              placeholder="Layer name"
              placeholderTextColor={colors.mutedForeground}
              returnKeyType="done"
              selectTextOnFocus
              style={[styles.renameInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
              testID={`loopz-layer-${index}-rename-input`}
              value={renameDraft}
            />
            <Pressable accessibilityRole="button" accessibilityLabel="Save layer name" onPress={saveRename} style={[styles.renameIconButton, { borderColor: colors.primary }]} testID={`loopz-layer-${index}-rename-save`}>
              <Ionicons name="checkmark" size={18} color={colors.primary} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel layer rename"
              onPress={() => { setRenameOpen(false); setRenameError(null); Keyboard.dismiss(); }}
              style={[styles.renameIconButton, { borderColor: colors.border }]}
              testID={`loopz-layer-${index}-rename-cancel`}
            >
              <Ionicons name="close" size={18} color={colors.secondary} />
            </Pressable>
          </View>
          {renameError ? <Text accessibilityLiveRegion="polite" style={[styles.renameError, { color: colors.destructive }]}>{renameError}</Text> : null}
        </View>
      ) : null}
      {offsetOpen ? (
        <View style={[styles.offsetEditor, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <View style={styles.offsetEditorHeading}>
            <Text style={[styles.offsetLabel, { color: colors.mutedForeground }]}>START OFFSET</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Close ${layer.name} start offset control`} onPress={() => setOffsetOpen(false)} style={styles.closeOffsetButton}>
              <Ionicons name="close" size={16} color={colors.secondary} />
            </Pressable>
          </View>
          <LoopzSlider
            accessibilityLabel={`${layer.name} start offset`}
            label="Loop position"
            value={layer.offsetPct}
            min={0}
            max={100}
            step={0.1}
            formatValue={(value) => {
              const offsetMs = Math.round(durationMs * value / 100);
              const offset = offsetMs < 1000 ? `${offsetMs} ms` : `${(offsetMs / 1000).toFixed(2)} s`;
              return `${offset} · ${Math.round(value)}%`;
            }}
            onChange={(offsetPct) => updateLayer(layer.id, { offsetPct })}
            testID={`loopz-layer-${index}-offset`}
          />
          <Text style={[styles.offsetHint, { color: colors.mutedForeground }]}>Saved for the next playback.</Text>
        </View>
      ) : null}
      <View style={styles.layerControls}>
        <LoopzSlider label="Volume" value={layer.volumePct} min={0} max={100} step={5} suffix="%" accessibilityLabel={`${layer.name} volume`} onChange={(volumePct) => updateLayer(layer.id, { volumePct })} testID={`loopz-layer-${index}-volume`} />
        <LoopzSlider label="Filter" value={layer.filterHz} min={80} max={20_000} step={500} formatValue={(value) => value >= 1000 ? `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)} kHz` : `${Math.round(value)} Hz`} accessibilityLabel={`${layer.name} filter`} onChange={(filterHz) => updateLayer(layer.id, { filterHz })} testID={`loopz-layer-${index}-filter`} />
        <LoopzSlider label="Drive" value={layer.distortionPct} min={0} max={100} step={5} suffix="%" accessibilityLabel={`${layer.name} drive`} onChange={(distortionPct) => updateLayer(layer.id, { distortionPct })} testID={`loopz-layer-${index}-drive`} />
        <LoopzSlider label="Fade In" value={layer.fadeInPct} min={0} max={100} step={5} suffix="%" accessibilityLabel={`${layer.name} fade in`} onChange={(fadeInPct) => updateLayer(layer.id, { fadeInPct })} testID={`loopz-layer-${index}-fade-in`} />
        <LoopzSlider label="Fade Out" value={layer.fadePct} min={0} max={100} step={5} suffix="%" accessibilityLabel={`${layer.name} fade out`} onChange={(fadePct) => updateLayer(layer.id, { fadePct })} testID={`loopz-layer-${index}-fade-out`} />
      </View>
    </View>
  );
}

function LayerMenuAction({
  label,
  icon,
  onPress,
  testID,
  destructive = false,
  disabled = false,
}: {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  testID: string;
  destructive?: boolean;
  disabled?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.layerMenuAction,
        {
          borderColor: destructive ? `${colors.destructive}75` : colors.border,
          backgroundColor: destructive ? `${colors.destructive}12` : colors.background,
          opacity: disabled ? 0.42 : 1,
        },
      ]}
      testID={testID}
    >
      <Ionicons name={icon} size={15} color={destructive ? colors.destructive : colors.secondary} />
      <Text style={[styles.layerMenuActionText, { color: destructive ? colors.destructive : colors.foreground }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  drawer: { flexShrink: 0, borderWidth: 1, borderRadius: 14, overflow: 'hidden', marginTop: 0 },
  handleArea: { minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, gap: 10 },
  handle: { width: 30, height: 4, borderRadius: 2 },
  drawerHeading: { flex: 1 },
  drawerTitle: { fontFamily: 'Inter_700Bold', fontSize: 12, letterSpacing: 0.4 },
  drawerHint: { fontFamily: 'Inter_600SemiBold', fontSize: 8, letterSpacing: 0.8, marginTop: 2 },
  moduleTabs: { height: 50, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 3, gap: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  moduleTab: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4, borderWidth: 1, borderRadius: 7 },
  moduleTabText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.8, textAlign: 'center' },
  moduleBody: { flex: 1, minHeight: 0 },
  moduleBodyContent: { padding: 9, paddingTop: 7, gap: 8 },
  controlsRow: { flexDirection: 'row', gap: 8 },
  buttonRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  progressText: { marginLeft: 'auto', fontFamily: 'Inter_700Bold', fontSize: 10 },
  clockPanel: { borderWidth: 1, borderRadius: 9, padding: 8, gap: 7 },
  clockHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionEyebrow: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.85 },
  clockRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  tempoControl: { flex: 1, minWidth: 120 },
  syncButton: { minWidth: 66, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderRadius: 7, paddingHorizontal: 8 },
  syncButtonText: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.55 },
  clockSettings: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  barsControl: { flex: 1, minWidth: 0, gap: 5 },
  barChoices: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  barChoice: { flex: 1, maxWidth: 48, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 6 },
  barChoiceText: { fontFamily: 'Inter_700Bold', fontSize: 10 },
  clickButton: { minWidth: 100, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 7, paddingHorizontal: 8 },
  clickButtonText: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.5 },
  transportHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 2 },
  playbackStatus: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  progressTrack: { width: 64, height: 3, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: 3, borderRadius: 2 },
  transportRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  transportControl: { flexBasis: 66, flexGrow: 1, minWidth: 62, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderRadius: 7, paddingHorizontal: 5 },
  transportControlText: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.35 },
  emptyCopy: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, paddingVertical: 8 },
  fileCopy: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginBottom: 4 },
  layerCard: { borderWidth: 1, borderRadius: 9, padding: 9, gap: 5 },
  layerHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  layerName: { flex: 1, fontFamily: 'Inter_700Bold', fontSize: 11 },
  smallAction: { minHeight: 44, minWidth: 52, borderWidth: 1, borderRadius: 7, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 },
  selectAction: { minHeight: 44, minWidth: 54, borderWidth: 1, borderRadius: 7, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 },
  previewAction: { width: 44, height: 44, borderWidth: 1, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  menuToggle: { width: 44, height: 44, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  smallActionText: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.5 },
  layerMenu: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, borderWidth: 1, borderRadius: 8, padding: 6 },
  layerMenuAction: { minHeight: 44, flexBasis: '46%', flexGrow: 1, borderWidth: 1, borderRadius: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 7 },
  layerMenuActionText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.45 },
  renameSection: { gap: 3 },
  renameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  renameInput: { flex: 1, minWidth: 0, minHeight: 44, borderWidth: 1, borderRadius: 7, paddingHorizontal: 10, fontFamily: 'Inter_500Medium', fontSize: 12 },
  renameIconButton: { width: 44, height: 44, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  renameError: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  offsetEditor: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingTop: 4, paddingBottom: 5, gap: 2 },
  offsetEditorHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeOffsetButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  offsetLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.9 },
  layerControls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  offsetHint: { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 13 },
});
