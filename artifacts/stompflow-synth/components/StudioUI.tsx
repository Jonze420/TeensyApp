import React, { ReactNode, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useTransport } from '@/contexts/TransportContext';
import { useLoopz } from '@/contexts/LoopzContext';
import { useStudioAppearance, type StudioOrientationPreference } from '@/contexts/StudioAppearanceContext';
import { useStudio } from '@/contexts/StudioContext';
import { useMidi } from '@/contexts/MidiContext';
import { STUDIO_THEME_OPTIONS } from '@/constants/colors';
import { useColors } from '@/hooks/useColors';
import { StudioControlMenus, type StudioControlMenu } from '@/components/StudioControlMenus';
import { stopAllSynthNotes } from '@/lib/synth-audio';

const QUICK_LINKS: Array<{
  label: string;
  route: Href;
  icon: React.ComponentProps<typeof Ionicons>['name'];
}> = [
  { label: 'Synth', route: '/', icon: 'musical-notes-outline' },
  { label: 'Sequence', route: '/sequence', icon: 'pulse-outline' },
  { label: 'LOOPZ', route: '/loopz', icon: 'disc-outline' },
  { label: 'Effects', route: '/effects', icon: 'options-outline' },
  { label: 'Library', route: '/library', icon: 'grid-outline' },
  { label: 'Projects', route: '/projects', icon: 'folder-outline' },
];

export function StudioScreen({
  title,
  eyebrow,
  subtitle,
  children,
  scrollable = true,
}: {
  title: string;
  eyebrow: string;
  subtitle?: string;
  children: ReactNode;
  scrollable?: boolean;
}) {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const gutter = width < 360 ? 12 : width >= 900 ? 28 : 18;
  const landscape = width > height;
  const screenHeading = (
    <>
      <Text style={[styles.eyebrow, { color: colors.secondary }]}>{eyebrow}</Text>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: colors.foreground, fontSize: width >= 1000 ? 34 : width < 360 ? 28 : 30 }]}
      >{title}</Text>
      {subtitle ? <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>{subtitle}</Text> : null}
    </>
  );
  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.screen, { backgroundColor: colors.background }]}>
      {scrollable ? (
        <KeyboardAwareScrollViewCompat
          style={styles.scroll}
          contentContainerStyle={{
            width: '100%',
            maxWidth: 1280,
            alignSelf: 'center',
            paddingHorizontal: gutter,
            paddingTop: Platform.OS === 'web' ? 12 : landscape ? 6 : 10,
            paddingBottom: Platform.OS === 'web' ? 34 : 18,
          }}
          keyboardShouldPersistTaps="handled"
          bottomOffset={24}
          showsVerticalScrollIndicator={false}
        >
          {screenHeading}
          {children}
        </KeyboardAwareScrollViewCompat>
      ) : (
        <View style={{
          flex: 1,
          minHeight: 0,
          width: '100%',
          maxWidth: 1280,
          alignSelf: 'center',
          paddingHorizontal: gutter,
          paddingTop: Platform.OS === 'web' ? 12 : landscape ? 6 : 10,
          paddingBottom: Platform.OS === 'web' ? 34 : 12,
        }}>
          {screenHeading}
          <View style={styles.fixedBody}>{children}</View>
        </View>
      )}
    </SafeAreaView>
  );
}

export function MasterTransportBar() {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const gutter = width < 360 ? 12 : width >= 900 ? 28 : 18;
  const landscape = width > height;
  const transport = useTransport();
  const loopz = useLoopz();
  const midi = useMidi();
  const { state, update, saveStudioLayout, loadStudioLayout, deleteStudioLayout } = useStudio();
  const router = useRouter();
  const { theme, setTheme, orientation, setOrientation, orientationError, storageError } = useStudioAppearance();
  const [activeMenu, setActiveMenu] = useState<StudioControlMenu>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [stopConfirmOpen, setStopConfirmOpen] = useState(false);
  const [hardwareMidiOpen, setHardwareMidiOpen] = useState(false);
  const [layoutName, setLayoutName] = useState('Live Jam Rig');
  const [layoutMessage, setLayoutMessage] = useState('');
  const isRecording = loopz.phase === 'recording' || loopz.phase === 'overdubbing';
  const captureActive = isRecording || loopz.isBusy;
  const isRunning = transport.playing || loopz.phase === 'playing';
  const statusColor = captureActive ? colors.destructive : isRunning ? colors.primary : colors.mutedForeground;
  const statusLabel = captureActive ? 'REC' : isRunning ? 'RUN' : 'IDLE';
  const midiStatus = midi.activeTransport
    ? `${midi.activeTransport.toUpperCase()} CONNECTED`
    : midi.bleStatus === 'scanning' ? 'SCANNING BLE'
      : midi.bleStatus === 'reconnecting' ? 'RECONNECTING'
        : midi.lastError ? 'CHECK MIDI' : midi.usbReady ? 'USB READY' : 'DISCONNECTED';

  const playAll = () => {
    transport.play();
    if (loopz.layers.length > 0 && !captureActive) void loopz.play();
  };
  const finishStopAll = () => {
    transport.stop();
    stopAllSynthNotes();
    void loopz.stop();
    setStopConfirmOpen(false);
  };
  const stopAll = () => {
    if (captureActive) {
      setStopConfirmOpen(true);
      return;
    }
    finishStopAll();
  };
  const actions: Array<{
    label: string;
    accessibilityLabel: string;
    icon: React.ComponentProps<typeof Ionicons>['name'];
    color: string;
    onPress: () => void;
    disabled?: boolean;
    testID: string;
  }> = [
    {
      label: 'PLAY ALL',
      accessibilityLabel: 'Play all',
      icon: 'play',
      color: colors.primary,
      onPress: playAll,
      disabled: transport.playing && !transport.externalClockActive,
      testID: 'master-play-all',
    },
    {
      label: 'STOP ALL',
      accessibilityLabel: 'Stop all',
      icon: 'stop',
      color: colors.destructive,
      onPress: stopAll,
      testID: 'master-stop-all',
    },
    {
      label: isRecording ? 'REC…' : 'REC',
      accessibilityLabel: isRecording ? 'Recording LOOPZ layer' : 'Record LOOPZ layer',
      icon: 'radio-button-on-outline',
      color: colors.destructive,
      onPress: () => { void loopz.recordLayer(); },
      disabled: !loopz.isHydrated || loopz.isBusy || isRecording,
      testID: 'master-record',
    },
    {
      label: 'OPTIONS',
      accessibilityLabel: 'Open quick navigation options',
      icon: 'grid-outline',
      color: colors.secondary,
      onPress: () => setOptionsOpen(true),
      testID: 'master-options',
    },
  ];

  return (
    <SafeAreaView edges={['top']} style={[styles.headerSafeArea, { backgroundColor: colors.background }]}>
      <StatusBar style={theme === 'daylight' ? 'dark' : 'light'} />
      <View style={[styles.headerWrapper, {
        width: '100%',
        maxWidth: 1280,
        alignSelf: 'center',
        paddingHorizontal: gutter,
        paddingTop: Platform.OS === 'web' ? 8 : landscape ? 6 : 10,
        zIndex: activeMenu ? 30 : 1,
        elevation: activeMenu ? 30 : 1,
      }]}>
        <View style={styles.toolbarStack}>
        <View
          accessibilityLabel={`Studio status: ${statusLabel}${transport.externalClockActive ? ', external MIDI clock' : ''}`}
          accessibilityRole="text"
          style={[styles.masterTransport, { borderColor: colors.border, backgroundColor: colors.card }]}
        >
          <View style={styles.masterTransportCopy}>
            <View style={[styles.transportStatusDot, { backgroundColor: statusColor }]} />
            <Text accessibilityLiveRegion="polite" style={[styles.masterTransportState, { color: statusColor }]} numberOfLines={1}>{statusLabel}</Text>
          </View>
          <View style={styles.masterTransportActions}>
            {actions.map((action) => (
              <Pressable
                key={action.testID}
                accessibilityRole="button"
                accessibilityLabel={action.accessibilityLabel}
                accessibilityState={{ disabled: action.disabled, busy: action.testID === 'master-record' && loopz.isBusy }}
                disabled={action.disabled}
                onPress={action.onPress}
                testID={action.testID}
                style={({ pressed }) => [
                  styles.transportAction,
                  { borderColor: `${action.color}99`, backgroundColor: `${action.color}18`, opacity: action.disabled ? 0.42 : pressed ? 0.68 : 1 },
                ]}
              >
                <Ionicons name={action.icon} size={14} color={action.color} />
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.88} style={[styles.transportActionLabel, { color: action.color }]}>{action.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <StudioControlMenus activeMenu={activeMenu} onActiveMenuChange={setActiveMenu} />
        </View>
      </View>

      <Modal
        visible={optionsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setOptionsOpen(false)}
      >
          <View style={[styles.optionsOverlay, { backgroundColor: `${colors.background}E8` }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close quick navigation"
            onPress={() => setOptionsOpen(false)}
            style={StyleSheet.absoluteFill}
          />
          <ScrollView
            style={styles.optionsModalScroll}
            contentContainerStyle={styles.optionsModalContent}
            showsVerticalScrollIndicator={false}
          >
            <View
              accessibilityViewIsModal
              style={[styles.optionsCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
            <View style={styles.optionsHeader}>
              <View style={styles.optionsHeaderCopy}>
                <Text accessibilityRole="header" style={[styles.optionsTitle, { color: colors.foreground }]}>STUDIO OPTIONS</Text>
                <Text style={[styles.optionsSubtitle, { color: colors.mutedForeground }]}>Workspaces, appearance, and orientation</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close quick navigation"
                onPress={() => setOptionsOpen(false)}
                testID="close-quick-navigation"
                style={[styles.optionsClose, { borderColor: colors.border }]}
              >
                <Ionicons name="close" size={19} color={colors.foreground} />
              </Pressable>
            </View>
            <View style={styles.quickLinkGrid}>
              {QUICK_LINKS.map((link) => (
                <Pressable
                  key={link.label}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${link.label}`}
                  onPress={() => {
                    setOptionsOpen(false);
                    router.replace(link.route);
                  }}
                  testID={`quick-navigation-${link.label.toLowerCase()}`}
                  style={({ pressed }) => [
                    styles.quickLink,
                    { borderColor: colors.border, backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Ionicons name={link.icon} size={18} color={colors.secondary} />
                  <Text style={[styles.quickLinkLabel, { color: colors.foreground }]}>{link.label}</Text>
                  <Ionicons name="chevron-forward" size={15} color={colors.mutedForeground} />
                </Pressable>
              ))}
            </View>
            <View style={[styles.displaySection, { borderTopColor: colors.border }]}>
              <Text accessibilityRole="header" style={[styles.displayHeading, { color: colors.mutedForeground }]}>APPEARANCE</Text>
              {[0, 1, 2].map((rowIndex) => (
                <View key={`theme-row-${rowIndex}`} style={styles.displayOptionRow}>
                  {STUDIO_THEME_OPTIONS.slice(rowIndex * 2, rowIndex * 2 + 2).map((option) => (
                    <DisplayOption
                      key={option.id}
                      label={option.label}
                      accessibilityLabel={`Use ${option.label} theme`}
                      icon={option.icon as React.ComponentProps<typeof Ionicons>['name']}
                      selected={theme === option.id}
                      onPress={() => setTheme(option.id)}
                      colors={colors}
                      testID={`theme-${option.id}`}
                    />
                  ))}
                </View>
              ))}
              <Text accessibilityRole="header" style={[styles.displayHeading, { color: colors.mutedForeground }]}>SCREEN ORIENTATION</Text>
              <View style={styles.displayOptionRow}>
                {([
                  { value: 'auto', label: 'AUTO', icon: 'sync-outline' },
                  { value: 'portrait', label: 'PORTRAIT', icon: 'phone-portrait-outline' },
                  { value: 'landscape', label: 'LANDSCAPE', icon: 'phone-landscape-outline' },
                ] as const).map((option) => (
                  <DisplayOption
                    key={option.value}
                    label={option.label}
                    accessibilityLabel={`Use ${option.value} screen orientation`}
                    icon={option.icon}
                    selected={orientation === option.value}
                    disabled={Platform.OS === 'web' && option.value !== 'auto'}
                    onPress={() => { void setOrientation(option.value as StudioOrientationPreference); }}
                    colors={colors}
                    testID={`orientation-${option.value}`}
                  />
                ))}
              </View>
              {Platform.OS === 'web' ? (
                <Text style={[styles.displayHelp, { color: colors.mutedForeground }]}>Web follows the browser or device orientation.</Text>
              ) : null}
              <Text accessibilityRole="header" style={[styles.displayHeading, { color: colors.mutedForeground }]}>SAVED STUDIO LAYOUTS</Text>
              <View style={styles.layoutForm}>
                <TextInput
                  accessibilityLabel="New studio layout name"
                  maxLength={32}
                  onChangeText={setLayoutName}
                  placeholder="Layout name"
                  placeholderTextColor={colors.mutedForeground}
                  style={[styles.layoutNameInput, { borderColor: colors.border, color: colors.foreground, backgroundColor: colors.muted }]}
                  testID="studio-layout-name"
                  value={layoutName}
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    try {
                      const saved = saveStudioLayout(layoutName);
                      setLayoutMessage(`Saved “${saved.name}”.`);
                    } catch (error) {
                      setLayoutMessage(error instanceof Error ? error.message : 'Could not save this layout.');
                    }
                  }}
                  testID="save-studio-layout"
                  style={[styles.layoutAction, { borderColor: colors.primary, backgroundColor: `${colors.primary}18` }]}
                >
                  <Text style={[styles.layoutActionText, { color: colors.primary }]}>SAVE</Text>
                </Pressable>
              </View>
              {state.savedLayouts.map((layout) => (
                <View key={layout.id} style={[styles.layoutEntry, { borderColor: colors.border, backgroundColor: colors.muted }]}>
                  <View style={styles.layoutEntryCopy}>
                    <Text numberOfLines={1} style={[styles.layoutEntryName, { color: colors.foreground }]}>{layout.name}</Text>
                    <Text style={[styles.layoutEntryMeta, { color: colors.mutedForeground }]}>{layout.theme.replaceAll('_', ' ').toUpperCase()}</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Load ${layout.name} layout`}
                    onPress={() => {
                      loadStudioLayout(layout.id);
                      setLayoutMessage(`Loaded “${layout.name}”.`);
                    }}
                    testID={`load-studio-layout-${layout.id}`}
                    style={[styles.layoutSmallAction, { borderColor: colors.secondary }]}
                  ><Text style={[styles.layoutActionText, { color: colors.secondary }]}>LOAD</Text></Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${layout.name} layout`}
                    onPress={() => {
                      const remove = () => deleteStudioLayout(layout.id);
                      if (Platform.OS === 'web' && typeof window !== 'undefined') {
                        if (window.confirm(`Delete saved layout “${layout.name}”?`)) remove();
                      } else {
                        Alert.alert('Delete saved layout?', `Delete “${layout.name}”?`, [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Delete', style: 'destructive', onPress: remove },
                        ]);
                      }
                    }}
                    testID={`delete-studio-layout-${layout.id}`}
                    style={[styles.layoutSmallAction, { borderColor: colors.border }]}
                  ><Text style={[styles.layoutActionText, { color: colors.mutedForeground }]}>DELETE</Text></Pressable>
                </View>
              ))}
              {layoutMessage ? <Text accessibilityLiveRegion="polite" style={[styles.displayHelp, { color: colors.secondary }]}>{layoutMessage}</Text> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Reset rack layout and theme"
                onPress={() => {
                  update({ workspaceLayouts: {} });
                  setTheme('neon_noir');
                  setLayoutMessage('Restored the default rack layout and Neon Noir theme.');
                }}
                testID="reset-studio-layout"
                style={[styles.layoutReset, { borderColor: colors.border, backgroundColor: colors.muted }]}
              ><Text style={[styles.layoutActionText, { color: colors.mutedForeground }]}>RESET DEFAULT LAYOUT</Text></Pressable>
              <Text accessibilityRole="header" style={[styles.displayHeading, { color: colors.mutedForeground }]}>HARDWARE MIDI</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: hardwareMidiOpen }}
                onPress={() => setHardwareMidiOpen((open) => !open)}
                testID="options-hardware-midi-toggle"
                style={[styles.hardwareToggle, { borderColor: colors.border, backgroundColor: colors.muted }]}
              >
                <Ionicons name="hardware-chip-outline" size={16} color={midi.isConnected ? colors.secondary : colors.mutedForeground} />
                <Text style={[styles.layoutEntryName, { color: colors.foreground }]}>BLE + USB MIDI</Text>
                <Text style={[styles.hardwareStatus, { color: midi.isConnected ? colors.secondary : colors.mutedForeground }]}>{midiStatus}</Text>
                <Ionicons name={hardwareMidiOpen ? 'chevron-up' : 'chevron-down'} size={15} color={colors.mutedForeground} />
              </Pressable>
              {hardwareMidiOpen ? (
                <View style={styles.hardwarePanel}>
                  <Text style={[styles.displayHelp, { color: colors.mutedForeground }]}>
                    Scan for BLE-MIDI devices or connect a USB MIDI interface. Device capabilities vary by browser and native build.
                  </Text>
                  <View style={styles.hardwareActions}>
                    <ActionButton label={midi.bleStatus === 'scanning' ? 'SCANNING BLE…' : 'SCAN BLE-MIDI'} disabled={midi.bleStatus === 'scanning' || midi.bleStatus === 'connecting'} onPress={() => { void midi.scanBle(); }} testID="options-scan-ble-midi" />
                    <ActionButton label="CONNECT USB MIDI" secondary onPress={() => { void midi.connectUsb(); }} testID="options-connect-usb-midi" />
                    {midi.activeTransport ? <ActionButton label="DISCONNECT BLE" destructive compact onPress={() => { void midi.disconnectBle(); }} testID="options-disconnect-midi" /> : null}
                  </View>
                  {midi.bleDevices.map((device) => {
                    const selected = midi.connectedBleId === device.id;
                    return (
                      <Pressable
                        key={device.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => { void (selected ? midi.disconnectBle() : midi.connectBle(device.id)); }}
                        testID={`options-ble-device-${device.id}`}
                        style={[styles.midiDeviceRow, { borderColor: selected ? colors.secondary : colors.border }]}
                      >
                        <Text numberOfLines={1} style={[styles.layoutEntryName, { color: colors.foreground }]}>{device.name}</Text>
                        <Text style={[styles.layoutActionText, { color: selected ? colors.secondary : colors.primary }]}>{selected ? 'CONNECTED' : 'CONNECT'}</Text>
                      </Pressable>
                    );
                  })}
                  {midi.usbOutputs.map((port) => {
                    const selected = midi.selectedUsbOutputId === port.id && midi.activeTransport === 'usb';
                    return (
                      <Pressable
                        key={`options-usb-${port.id}`}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => midi.selectUsbOutput(port.id)}
                        testID={`options-usb-output-${port.id}`}
                        style={[styles.midiDeviceRow, { borderColor: selected ? colors.secondary : colors.border }]}
                      >
                        <Text numberOfLines={1} style={[styles.layoutEntryName, { color: colors.foreground }]}>{port.name}</Text>
                        <Text style={[styles.layoutActionText, { color: selected ? colors.secondary : colors.mutedForeground }]}>{selected ? 'SENDING' : 'USE OUTPUT'}</Text>
                      </Pressable>
                    );
                  })}
                  {midi.lastError ? <Text accessibilityLiveRegion="polite" style={[styles.displayHelp, { color: colors.destructive }]}>{midi.lastError}</Text> : null}
                  <Text style={[styles.displayHelp, { color: colors.mutedForeground }]}>
                    {Platform.OS === 'web'
                      ? 'Web MIDI and BLE-MIDI require a supported Chromium browser over HTTPS.'
                      : 'BLE/USB MIDI on phones requires the custom native build; Expo Go does not include those native modules.'}
                  </Text>
                </View>
              ) : null}
              {orientationError || storageError ? (
                <Text accessibilityLiveRegion="polite" style={[styles.displayHelp, { color: colors.destructive }]}>
                  {orientationError || storageError}
                </Text>
              ) : null}
            </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={stopConfirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setStopConfirmOpen(false)}
      >
        <View style={[styles.optionsOverlay, { backgroundColor: `${colors.background}E8` }]}>
          <View
            accessibilityViewIsModal
            style={[styles.optionsCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Text accessibilityRole="header" style={[styles.optionsTitle, { color: colors.foreground }]}>Stop all and discard this take?</Text>
            <Text style={[styles.optionsSubtitle, styles.stopConfirmationCopy, { color: colors.mutedForeground }]}>
              The unfinished LOOPZ recording will be discarded. Existing layers will stay saved.
            </Text>
            <View style={styles.stopConfirmationActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Keep recording"
                onPress={() => setStopConfirmOpen(false)}
                testID="keep-loopz-recording"
                style={[styles.confirmationButton, { borderColor: colors.border, backgroundColor: colors.muted }]}
              >
                <Text style={[styles.quickLinkLabel, { color: colors.foreground }]}>KEEP RECORDING</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Stop all and discard the unfinished take"
                onPress={finishStopAll}
                testID="confirm-stop-all"
                style={[styles.confirmationButton, { borderColor: `${colors.destructive}99`, backgroundColor: `${colors.destructive}18` }]}
              >
                <Text style={[styles.quickLinkLabel, { color: colors.destructive }]}>STOP + DISCARD</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function DisplayOption({
  label,
  accessibilityLabel,
  icon,
  selected,
  disabled = false,
  onPress,
  colors,
  testID,
}: {
  label: string;
  accessibilityLabel: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useColors>;
  testID: string;
}) {
  const color = selected ? colors.secondary : colors.mutedForeground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.displayOption,
        {
          borderColor: selected ? colors.secondary : colors.border,
          backgroundColor: selected ? `${colors.secondary}16` : colors.muted,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <Ionicons name={icon} size={16} color={color} />
      <Text numberOfLines={1} style={[styles.displayOptionLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: object }) {
  const colors = useColors();
  return <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }, style]}>{children}</View>;
}

export function SectionTitle({ children, trailing }: { children: ReactNode; trailing?: ReactNode }) {
  const colors = useColors();
  return (
    <View style={styles.sectionRow}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{children}</Text>
      {trailing}
    </View>
  );
}

export function Tag({ children, tone = 'primary' }: { children: ReactNode; tone?: 'primary' | 'secondary' | 'muted' }) {
  const colors = useColors();
  const color = tone === 'secondary' ? colors.secondary : tone === 'muted' ? colors.mutedForeground : colors.primary;
  return <View style={[styles.tag, { borderColor: `${color}66`, backgroundColor: `${color}16` }]}><Text style={[styles.tagText, { color }]}>{children}</Text></View>;
}

export function ActionButton({
  label,
  onPress,
  icon,
  secondary = false,
  destructive = false,
  disabled = false,
  testID,
  compact = false,
}: {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
  secondary?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  testID?: string;
  compact?: boolean;
}) {
  const colors = useColors();
  const accent = destructive ? colors.destructive : secondary ? colors.secondary : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        { borderColor: `${accent}99`, backgroundColor: `${accent}18`, opacity: disabled ? 0.4 : pressed ? 0.72 : 1 },
      ]}
    >
      {icon}
      <Text style={[styles.buttonText, { color: accent }]}>{label}</Text>
    </Pressable>
  );
}

export function Stepper({
  label,
  value,
  min,
  max,
  step,
  onChange,
  suffix = '',
  testID,
  disabled = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  suffix?: string;
  testID?: string;
  disabled?: boolean;
}) {
  const colors = useColors();
  const change = (delta: number) => onChange(Number(Math.min(max, Math.max(min, value + delta)).toFixed(3)));
  return (
    <View style={styles.stepper}>
      <Text style={[styles.stepperLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <View style={styles.stepperControls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => change(-step)}
          testID={testID ? `${testID}-decrease` : undefined}
          style={[styles.stepButton, { borderColor: colors.border, backgroundColor: colors.muted }, disabled ? styles.disabled : null]}
        ><Text style={[styles.stepSymbol, { color: colors.foreground }]}>−</Text></Pressable>
        <Text accessibilityLiveRegion="polite" style={[styles.stepValue, { color: colors.foreground }]}>{value}{suffix}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => change(step)}
          testID={testID ? `${testID}-increase` : undefined}
          style={[styles.stepButton, { borderColor: colors.border, backgroundColor: colors.muted }, disabled ? styles.disabled : null]}
        ><Text style={[styles.stepSymbol, { color: colors.foreground }]}>+</Text></Pressable>
      </View>
    </View>
  );
}

export function StatusMessage({ children, tone = 'secondary' }: { children: ReactNode; tone?: 'secondary' | 'error' }) {
  const colors = useColors();
  return <Text accessibilityRole="text" style={[styles.status, { color: tone === 'error' ? colors.destructive : colors.secondary }]}>{children}</Text>;
}

export function SheetSpacer() {
  return <View style={{ height: 14 }} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerSafeArea: { zIndex: 40, overflow: 'visible' },
  headerWrapper: { position: 'relative', overflow: 'visible' },
  scroll: { flex: 1 },
  fixedBody: { flex: 1, minHeight: 0 },
  toolbarStack: { position: 'relative', zIndex: 40, overflow: 'visible' },
  masterTransport: { minHeight: 56, borderWidth: 1, borderRadius: 12, paddingHorizontal: 6, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 5 },
  masterTransportCopy: { width: 31, flexShrink: 0, alignItems: 'center', justifyContent: 'center', gap: 3 },
  transportStatusDot: { width: 7, height: 7, borderRadius: 4 },
  masterTransportState: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.4 },
  masterTransportActions: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  transportAction: { flex: 1, minWidth: 0, minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 2, paddingVertical: 3, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 },
  transportActionLabel: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.1, textAlign: 'center' },
  optionsOverlay: { flex: 1, justifyContent: 'center', padding: 18 },
  optionsCard: { width: '100%', maxWidth: 390, alignSelf: 'center', borderWidth: 1, borderRadius: 14, padding: 15 },
  optionsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
  optionsHeaderCopy: { flex: 1, gap: 4 },
  optionsTitle: { fontFamily: 'Inter_700Bold', fontSize: 14, letterSpacing: 0.9 },
  optionsSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  optionsModalScroll: { width: '100%' },
  optionsModalContent: { flexGrow: 1, justifyContent: 'center', paddingVertical: 4 },
  stopConfirmationCopy: { marginTop: 8, lineHeight: 18 },
  stopConfirmationActions: { flexDirection: 'row', gap: 8, marginTop: 16 },
  confirmationButton: { minHeight: 46, flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 8, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  optionsClose: { width: 42, height: 42, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  quickLinkGrid: { gap: 7 },
  quickLink: { minHeight: 46, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 9 },
  quickLinkLabel: { flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  displaySection: { borderTopWidth: 1, marginTop: 14, paddingTop: 12, gap: 8 },
  displayHeading: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1 },
  displayOptionRow: { flexDirection: 'row', gap: 7 },
  displayOption: { minHeight: 44, minWidth: 0, flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 4, paddingVertical: 5, alignItems: 'center', justifyContent: 'center', gap: 3 },
  displayOptionLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.2 },
  displayHelp: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 15 },
  layoutForm: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  layoutNameInput: { flex: 1, minWidth: 0, minHeight: 42, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, fontFamily: 'Inter_500Medium', fontSize: 12 },
  layoutAction: { minHeight: 40, minWidth: 54, borderWidth: 1, borderRadius: 7, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center' },
  layoutSmallAction: { minHeight: 34, borderWidth: 1, borderRadius: 7, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  layoutActionText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.5 },
  layoutEntry: { minHeight: 47, borderWidth: 1, borderRadius: 8, padding: 6, flexDirection: 'row', alignItems: 'center', gap: 7 },
  layoutEntryCopy: { flex: 1, minWidth: 0, gap: 2 },
  layoutEntryName: { flex: 1, minWidth: 0, fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  layoutEntryMeta: { fontFamily: 'Inter_400Regular', fontSize: 8, letterSpacing: 0.5 },
  layoutReset: { minHeight: 40, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  hardwareToggle: { minHeight: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  hardwareStatus: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.3, flexShrink: 0 },
  hardwarePanel: { gap: 8 },
  hardwareActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  midiDeviceRow: { minHeight: 40, borderWidth: 1, borderRadius: 7, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  eyebrow: { fontFamily: 'Inter_600SemiBold', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontFamily: 'Inter_700Bold', fontSize: 30, lineHeight: 36, marginTop: 6 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 19, marginTop: 5, marginBottom: 11 },
  panel: { borderWidth: 1, borderRadius: 12, padding: 15, marginTop: 13 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  sectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 16, flex: 1 },
  tag: { borderWidth: 1, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7, alignSelf: 'flex-start' },
  tagText: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 0.7 },
  button: { minHeight: 44, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 9, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, borderRadius: 8 },
  buttonCompact: { minHeight: 38, paddingHorizontal: 10 },
  buttonText: { fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 0.7 },
  stepper: { minWidth: 106, flex: 1, paddingVertical: 6 },
  stepperLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 11, letterSpacing: 0.7, textTransform: 'uppercase', marginBottom: 7 },
  stepperControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7 },
  stepButton: { width: 38, height: 38, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.45 },
  stepSymbol: { fontSize: 20, lineHeight: 22, fontWeight: '700' },
  stepValue: { fontFamily: 'Inter_700Bold', fontSize: 15, minWidth: 36, textAlign: 'center' },
  status: { fontFamily: 'Inter_500Medium', fontSize: 13, lineHeight: 19, marginTop: 10 },
});
