import React, { useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAudioEngine } from '@/contexts/AudioEngineContext';
import { useMidi } from '@/contexts/MidiContext';
import { useStudio } from '@/contexts/StudioContext';
import { useColors } from '@/hooks/useColors';

export type StudioControlMenu = 'input' | 'output' | 'save' | 'load' | null;

const MENUS: Array<{
  id: Exclude<StudioControlMenu, null>;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}> = [
  { id: 'input', label: 'INPUT', icon: 'mic-outline' },
  { id: 'output', label: 'OUTPUT', icon: 'volume-high-outline' },
  { id: 'save', label: 'SAVE', icon: 'save-outline' },
  { id: 'load', label: 'LOAD', icon: 'folder-open-outline' },
];

export function StudioControlMenus({
  activeMenu,
  onActiveMenuChange,
}: {
  activeMenu: StudioControlMenu;
  onActiveMenuChange: (menu: StudioControlMenu) => void;
}) {
  const colors = useColors();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const { state, update, saveProject, loadProject } = useStudio();
  const audio = useAudioEngine();
  const midi = useMidi();
  const [message, setMessage] = useState('');
  const maxMenuHeight = Math.max(150, Math.min(480, height - 190));

  const toggleMenu = (menu: Exclude<StudioControlMenu, null>) => {
    setMessage('');
    onActiveMenuChange(activeMenu === menu ? null : menu);
  };

  const openProjects = () => {
    onActiveMenuChange(null);
    router.push('/projects');
  };

  const saveSnapshot = () => {
    try {
      const saved = saveProject(state.projectName);
      setMessage(`Saved “${saved.projectName}” on this device.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save this snapshot.');
    }
  };

  const loadSnapshot = (project: (typeof state.savedProjects)[number]) => {
    const applySnapshot = () => {
      try {
        loadProject(project);
        setMessage(`Loaded “${project.projectName}”.`);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Could not load this snapshot.');
      }
    };
    const description = `Load “${project.projectName}” and replace the current synth, sequence, and pedalboard settings?`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(description)) applySnapshot();
      return;
    }
    Alert.alert('Load saved snapshot?', description, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Load snapshot', onPress: applySnapshot },
    ]);
  };

  const renderMenu = () => {
    if (activeMenu === 'input') {
      return (
        <>
          <MenuHeading title="LIVE AUDIO INPUT" />
          <MenuAction
            label={audio.inputEnabled ? 'Stop live input' : 'Enable live input'}
            detail={audio.inputEnabled ? 'Input is active' : 'Requests microphone permission when selected'}
            icon={audio.inputEnabled ? 'stop-circle-outline' : 'mic-outline'}
            onPress={() => { void (audio.inputEnabled ? audio.disableInput() : audio.enableInput()); }}
            selected={audio.inputEnabled}
            colors={colors}
            testID="header-live-input-toggle"
          />
          {audio.inputEnabled ? (
            <>
              <MenuAction
                label="System default input"
                detail="Use the input selected by the operating system"
                onPress={() => { void audio.chooseInput('default'); }}
                selected={audio.selectedInputId === 'default'}
                colors={colors}
                testID="header-audio-input-default"
              />
              {audio.inputs.map((device) => (
                <MenuAction
                  key={device.id}
                  label={device.label}
                  detail={audio.selectedInputId === device.id ? 'Selected audio input' : undefined}
                  onPress={() => { void audio.chooseInput(device.id); }}
                  selected={audio.selectedInputId === device.id}
                  colors={colors}
                  testID={`header-audio-input-${device.id}`}
                />
              ))}
              <MenuAction
                label="Refresh audio inputs"
                icon="refresh-outline"
                onPress={() => { void audio.refreshInputs(); }}
                colors={colors}
                testID="header-refresh-audio-inputs"
              />
            </>
          ) : (
            <MenuCopy colors={colors}>
              Enable live input to discover available microphones and audio interfaces.
            </MenuCopy>
          )}

          <MenuHeading title="INPUT ROUTING" />
          <View style={styles.modeRow}>
            {(['SYNTH_ONLY', 'GUITAR_LINE', 'HYBRID_MIX'] as const).map((mode) => (
              <MenuAction
                key={mode}
                label={mode.replace('_', ' ')}
                compact
                selected={state.busMode === mode}
                onPress={() => update({ busMode: mode })}
                colors={colors}
                testID={`header-input-mode-${mode}`}
              />
            ))}
          </View>

          <MenuHeading title="MIDI INPUT" />
          <View style={styles.modeRow}>
            <MenuAction
              label={midi.bleStatus === 'scanning' ? 'Scanning BLE…' : 'Scan BLE-MIDI'}
              icon="bluetooth-outline"
              disabled={midi.bleStatus === 'scanning' || midi.bleStatus === 'connecting'}
              onPress={() => { void midi.scanBle(); }}
              colors={colors}
              testID="header-midi-scan-ble"
            />
            <MenuAction
              label={midi.usbReady ? 'Refresh USB MIDI' : 'Connect USB MIDI'}
              icon="hardware-chip-outline"
              onPress={() => { void midi.connectUsb(); }}
              colors={colors}
              testID="header-midi-connect-usb"
            />
          </View>
          {midi.usbInputs.map((port) => (
            <MenuAction
              key={port.id}
              label={port.name}
              detail={midi.selectedUsbInputId === port.id ? 'Listening for MIDI input' : 'Select MIDI input'}
              selected={midi.selectedUsbInputId === port.id}
              onPress={() => midi.selectUsbInput(port.id)}
              colors={colors}
              testID={`header-midi-input-${port.id}`}
            />
          ))}
          {midi.bleDevices.map((device) => (
            <MenuAction
              key={device.id}
              label={device.name}
              detail={midi.connectedBleId === device.id ? 'Connected for MIDI input and output' : 'Connect BLE-MIDI device'}
              selected={midi.connectedBleId === device.id}
              onPress={() => {
                void (midi.connectedBleId === device.id
                  ? midi.disconnectBle()
                  : midi.connectBle(device.id));
              }}
              colors={colors}
              testID={`header-midi-ble-${device.id}`}
            />
          ))}
          {audio.message || midi.lastError ? (
            <MenuCopy colors={colors} tone="secondary">
              {audio.message || midi.lastError}
            </MenuCopy>
          ) : null}
        </>
      );
    }

    if (activeMenu === 'output') {
      return (
        <>
          <MenuHeading title="AUDIO OUTPUT" />
          <MenuCopy colors={colors}>
            Audio follows the speaker or headphones selected by your device. Adjust its level here.
          </MenuCopy>
          <MiniStepper
            label="Master volume"
            value={state.masterVolume}
            min={0}
            max={100}
            step={5}
            suffix="%"
            onChange={(masterVolume) => update({ masterVolume })}
            colors={colors}
            testID="header-master-volume"
          />

          <MenuHeading title="MIDI OUTPUT" />
          {!midi.usbReady ? (
            <MenuAction
              label="Connect USB MIDI"
              detail="Find available USB MIDI outputs"
              icon="hardware-chip-outline"
              onPress={() => { void midi.connectUsb(); }}
              colors={colors}
              testID="header-midi-output-connect-usb"
            />
          ) : null}
          {midi.usbOutputs.map((port) => (
            <MenuAction
              key={port.id}
              label={port.name}
              detail={midi.selectedUsbOutputId === port.id && midi.activeTransport === 'usb' ? 'Sending MIDI here' : 'Select MIDI output'}
              selected={midi.selectedUsbOutputId === port.id && midi.activeTransport === 'usb'}
              onPress={() => midi.selectUsbOutput(port.id)}
              colors={colors}
              testID={`header-midi-output-${port.id}`}
            />
          ))}
          <MenuAction
            label={midi.bleStatus === 'scanning' ? 'Scanning BLE…' : 'Scan BLE-MIDI'}
            detail={midi.bleDeviceName && midi.activeTransport === 'ble' ? `Sending to ${midi.bleDeviceName}` : 'BLE-MIDI devices support input and output'}
            icon="bluetooth-outline"
            disabled={midi.bleStatus === 'scanning' || midi.bleStatus === 'connecting'}
            onPress={() => { void midi.scanBle(); }}
            colors={colors}
            testID="header-midi-output-scan-ble"
          />
          {midi.bleDevices.map((device) => (
            <MenuAction
              key={device.id}
              label={device.name}
              detail={midi.connectedBleId === device.id ? 'Connected MIDI output' : 'Connect BLE-MIDI output'}
              selected={midi.connectedBleId === device.id}
              onPress={() => {
                void (midi.connectedBleId === device.id
                  ? midi.disconnectBle()
                  : midi.connectBle(device.id));
              }}
              colors={colors}
              testID={`header-midi-output-ble-${device.id}`}
            />
          ))}
          {midi.lastError ? <MenuCopy colors={colors} tone="secondary">{midi.lastError}</MenuCopy> : null}
        </>
      );
    }

    if (activeMenu === 'save') {
      return (
        <>
          <MenuHeading title="SAVE CURRENT STUDIO" />
          <MenuCopy colors={colors}>
            Save a local snapshot of “{state.projectName}”, or open Projects to export a portable `.420` file.
          </MenuCopy>
          <MenuAction
            label="Save snapshot"
            detail="Keep synth, sequence, and pedalboard settings on this device"
            icon="save-outline"
            onPress={saveSnapshot}
            colors={colors}
            testID="header-save-snapshot"
          />
          <MenuAction
            label="Export .420 project"
            detail="Open the full StompFlow project export options"
            icon="share-outline"
            onPress={openProjects}
            colors={colors}
            testID="header-export-project"
          />
          {message ? <MenuCopy colors={colors} tone="secondary">{message}</MenuCopy> : null}
        </>
      );
    }

    if (activeMenu === 'load') {
      return (
        <>
          <MenuHeading title="LOAD A STUDIO" />
          {state.savedProjects.length === 0 ? (
            <MenuCopy colors={colors}>No saved snapshots yet. Import a `.420` project or save a snapshot first.</MenuCopy>
          ) : (
            state.savedProjects.map((project) => (
              <MenuAction
                key={project.id}
                label={project.projectName}
                detail={`Saved ${new Date(project.updatedAt).toLocaleDateString()}`}
                icon="folder-open-outline"
                onPress={() => loadSnapshot(project)}
                colors={colors}
                testID={`header-load-snapshot-${project.id}`}
              />
            ))
          )}
          <MenuAction
            label="Import .420 project"
            detail="Open Projects to choose a StompFlow or LOOPZ file"
            icon="document-outline"
            onPress={openProjects}
            colors={colors}
            testID="header-import-project"
          />
          {message ? <MenuCopy colors={colors} tone="secondary">{message}</MenuCopy> : null}
        </>
      );
    }
    return null;
  };

  return (
    <View style={styles.root}>
      <View style={styles.menuRow}>
        {MENUS.map((menu) => {
          const selected = activeMenu === menu.id;
          const accent = selected ? colors.secondary : colors.mutedForeground;
          return (
            <Pressable
              key={menu.id}
              accessibilityRole="button"
              accessibilityLabel={`${menu.label.toLowerCase()} menu`}
              accessibilityState={{ expanded: selected }}
              onPress={() => toggleMenu(menu.id)}
              testID={`header-menu-${menu.id}`}
              style={({ pressed }) => [
                styles.menuTrigger,
                {
                  borderColor: selected ? colors.secondary : colors.border,
                  backgroundColor: selected ? `${colors.secondary}16` : colors.card,
                  opacity: pressed ? 0.72 : 1,
                  paddingHorizontal: width < 430 ? 3 : 7,
                  gap: width < 430 ? 2 : 5,
                },
              ]}
            >
              <Ionicons name={menu.icon} size={12} color={accent} />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82} style={[styles.menuTriggerText, { color: accent, fontSize: width < 430 ? 9 : 10 }]}>{menu.label}</Text>
              <Ionicons name={selected ? 'chevron-up' : 'chevron-down'} size={10} color={accent} />
            </Pressable>
          );
        })}
      </View>
      {activeMenu ? (
        <View
          accessibilityLabel={`${activeMenu} selection menu`}
          style={[
            styles.popover,
            { backgroundColor: colors.card, borderColor: colors.border, maxHeight: maxMenuHeight, width: Math.min(width - 24, 360) },
          ]}
        >
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.popoverContent}>
            {renderMenu()}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

function MenuHeading({ title }: { title: string }) {
  const colors = useColors();
  return <Text accessibilityRole="header" style={[styles.menuHeading, { color: colors.mutedForeground }]}>{title}</Text>;
}

function MenuCopy({ children, colors, tone = 'muted' }: { children: React.ReactNode; colors: ReturnType<typeof useColors>; tone?: 'muted' | 'secondary' }) {
  return <Text style={[styles.menuCopy, { color: tone === 'secondary' ? colors.secondary : colors.mutedForeground }]}>{children}</Text>;
}

function MenuAction({
  label,
  detail,
  icon,
  onPress,
  selected = false,
  disabled = false,
  compact = false,
  colors,
  testID,
}: {
  label: string;
  detail?: string;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  compact?: boolean;
  colors: ReturnType<typeof useColors>;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.menuAction,
        compact ? styles.menuActionCompact : null,
        { borderColor: selected ? colors.secondary : colors.border, backgroundColor: selected ? `${colors.secondary}16` : colors.background, opacity: disabled ? 0.45 : pressed ? 0.72 : 1 },
      ]}
    >
      {icon ? <Ionicons name={icon} size={16} color={selected ? colors.secondary : colors.foreground} /> : null}
      <View style={styles.menuActionCopy}>
        <Text numberOfLines={1} style={[styles.menuActionLabel, { color: selected ? colors.secondary : colors.foreground }]}>{label}</Text>
        {detail ? <Text numberOfLines={2} style={[styles.menuActionDetail, { color: colors.mutedForeground }]}>{detail}</Text> : null}
      </View>
      {selected ? <Ionicons name="checkmark" size={15} color={colors.secondary} /> : null}
    </Pressable>
  );
}

function MiniStepper({
  label,
  value,
  min,
  max,
  step,
  suffix,
  onChange,
  colors,
  testID,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix: string;
  onChange: (value: number) => void;
  colors: ReturnType<typeof useColors>;
  testID: string;
}) {
  const change = (delta: number) => onChange(Math.min(max, Math.max(min, value + delta)));
  return (
    <View style={[styles.stepper, { borderColor: colors.border }]}>
      <Text style={[styles.stepperLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${label}`}
        onPress={() => change(-step)}
        testID={`${testID}-decrease`}
        style={[styles.stepButton, { borderColor: colors.border, backgroundColor: colors.background }]}
      ><Text style={[styles.stepButtonText, { color: colors.foreground }]}>−</Text></Pressable>
      <Text accessibilityLiveRegion="polite" style={[styles.stepValue, { color: colors.foreground }]}>{value}{suffix}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Increase ${label}`}
        onPress={() => change(step)}
        testID={`${testID}-increase`}
        style={[styles.stepButton, { borderColor: colors.border, backgroundColor: colors.background }]}
      ><Text style={[styles.stepButtonText, { color: colors.foreground }]}>+</Text></Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'relative', zIndex: 40, overflow: 'visible' },
  menuRow: { flexDirection: 'row', gap: 5, marginTop: 5 },
  menuTrigger: { flex: 1, minWidth: 0, minHeight: 40, borderWidth: 1, borderRadius: 7, paddingHorizontal: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  menuTriggerText: { flexShrink: 1, minWidth: 0, fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.2 },
  popover: { position: 'absolute', top: '100%', left: 0, borderWidth: 1, borderRadius: 12, marginTop: 6, zIndex: 50, elevation: 14, overflow: 'hidden' },
  popoverContent: { padding: 10, gap: 7 },
  menuHeading: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1, marginTop: 4 },
  menuCopy: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
  menuAction: { minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuActionCompact: { flex: 1, minWidth: 90, justifyContent: 'center' },
  menuActionCopy: { flex: 1, minWidth: 0, gap: 2 },
  menuActionLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  menuActionDetail: { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 14 },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stepper: { minHeight: 62, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepperLabel: { flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  stepButton: { width: 42, height: 42, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  stepButtonText: { fontSize: 20, lineHeight: 24, fontWeight: '700' },
  stepValue: { minWidth: 48, textAlign: 'center', fontFamily: 'Inter_700Bold', fontSize: 14 },
});
