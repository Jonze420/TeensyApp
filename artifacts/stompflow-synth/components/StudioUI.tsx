import React, { ReactNode, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter, type Href } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useTransport } from '@/contexts/TransportContext';
import { useLoopz } from '@/contexts/LoopzContext';
import { useColors } from '@/hooks/useColors';
import { StudioControlMenus, type StudioControlMenu } from '@/components/StudioControlMenus';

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
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [activeMenu, setActiveMenu] = useState<StudioControlMenu>(null);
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
      {activeMenu ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close control menu"
          onPress={() => setActiveMenu(null)}
          style={[StyleSheet.absoluteFill, styles.menuDismissLayer]}
        />
      ) : null}
      <View style={[styles.headerWrapper, {
        width: '100%',
        maxWidth: 1280,
        alignSelf: 'center',
        paddingHorizontal: gutter,
        paddingTop: Platform.OS === 'web' ? Math.max(67, insets.top) : landscape ? 6 : 10,
        zIndex: activeMenu ? 30 : 1,
        elevation: activeMenu ? 30 : 1,
      }]}>
        <MasterTransportBar activeMenu={activeMenu} onActiveMenuChange={setActiveMenu} />
      </View>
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

function MasterTransportBar({
  activeMenu,
  onActiveMenuChange,
}: {
  activeMenu: StudioControlMenu;
  onActiveMenuChange: (menu: StudioControlMenu) => void;
}) {
  const colors = useColors();
  const transport = useTransport();
  const loopz = useLoopz();
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [stopConfirmOpen, setStopConfirmOpen] = useState(false);
  const isRecording = loopz.phase === 'recording' || loopz.phase === 'overdubbing';
  const captureActive = isRecording || loopz.isBusy;
  const isRunning = transport.playing || loopz.phase === 'playing';
  const statusColor = captureActive ? colors.destructive : isRunning ? colors.primary : colors.mutedForeground;
  const statusLabel = captureActive ? 'REC' : isRunning ? 'RUN' : 'IDLE';

  const playAll = () => {
    transport.play();
    if (loopz.layers.length > 0 && !captureActive) void loopz.play();
  };
  const finishStopAll = () => {
    transport.stop();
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
      label: isRecording ? 'REC…' : 'RECORD',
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
      onPress: () => {
        onActiveMenuChange(null);
        setOptionsOpen(true);
      },
      testID: 'master-options',
    },
  ];

  return (
    <>
      <View style={styles.toolbarStack}>
        <View
          accessibilityLabel={`Studio status: ${statusLabel}${transport.externalClockActive ? ', external MIDI clock' : ''}`}
          accessibilityRole="text"
          style={[styles.masterTransport, { borderColor: colors.border, backgroundColor: colors.card }]}
        >
          <View style={styles.masterTransportCopy}>
            <View style={[styles.studioBrandMark, { borderColor: colors.secondary, backgroundColor: `${colors.secondary}16` }]}>
              <Text style={[styles.studioBrandInitials, { color: colors.primary }]}>SF</Text>
            </View>
            <View style={styles.studioBrandCopy}>
              <Text style={[styles.studioBrandName, { color: colors.foreground }]}>STOMPFLOW</Text>
              <View style={styles.studioStatus}>
                <View style={[styles.transportStatusDot, { backgroundColor: statusColor }]} />
                <Text accessibilityLiveRegion="polite" style={[styles.masterTransportState, { color: statusColor }]} numberOfLines={1}>{statusLabel}</Text>
              </View>
            </View>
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
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={[styles.transportActionLabel, { color: action.color }]}>
                  {width < 390 ? ({
                    'master-play-all': 'PLAY',
                    'master-stop-all': 'STOP',
                    'master-record': 'REC',
                    'master-options': 'MENU',
                  } as Record<string, string>)[action.testID] : action.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <StudioControlMenus activeMenu={activeMenu} onActiveMenuChange={onActiveMenuChange} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.studioQuickNav}
          accessibilityLabel="Studio page navigation"
        >
          {QUICK_LINKS.map((link) => {
            const active = pathname === link.route || (link.route === '/' && (pathname === '/index' || pathname === '/'));
            return (
              <Pressable
                key={link.label}
                accessibilityRole="button"
                accessibilityLabel={`Open ${link.label} page`}
                accessibilityState={{ selected: active }}
                onPress={() => router.replace(link.route)}
                testID={`studio-tab-${link.label.toLowerCase()}`}
                style={({ pressed }) => [
                  styles.studioQuickNavItem,
                  {
                    borderColor: active ? `${colors.primary}80` : colors.border,
                    backgroundColor: active ? `${colors.primary}16` : colors.card,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <Ionicons name={link.icon} size={12} color={active ? colors.primary : colors.mutedForeground} />
                <Text numberOfLines={1} style={[styles.studioQuickNavLabel, { color: active ? colors.primary : colors.mutedForeground }]}>{link.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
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
          <View
            accessibilityViewIsModal
            style={[styles.optionsCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <View style={styles.optionsHeader}>
              <View style={styles.optionsHeaderCopy}>
                <Text accessibilityRole="header" style={[styles.optionsTitle, { color: colors.foreground }]}>QUICK NAVIGATION</Text>
                <Text style={[styles.optionsSubtitle, { color: colors.mutedForeground }]}>Open a studio workspace</Text>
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
          </View>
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
    </>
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
  headerWrapper: { position: 'relative', overflow: 'visible' },
  menuDismissLayer: { zIndex: 10, elevation: 10 },
  scroll: { flex: 1 },
  fixedBody: { flex: 1, minHeight: 0 },
  toolbarStack: { position: 'relative', zIndex: 40, overflow: 'visible' },
  masterTransport: { minHeight: 60, borderWidth: 1, borderRadius: 12, paddingHorizontal: 6, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 6 },
  masterTransportCopy: { width: 82, flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  studioBrandMark: { width: 29, height: 29, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  studioBrandInitials: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: -0.3 },
  studioBrandCopy: { minWidth: 0, gap: 4 },
  studioBrandName: { fontFamily: 'Inter_700Bold', fontSize: 7, letterSpacing: 0.3 },
  studioStatus: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  transportStatusDot: { width: 7, height: 7, borderRadius: 4 },
  masterTransportState: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.4 },
  masterTransportActions: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  transportAction: { flex: 1, minWidth: 0, minHeight: 46, borderWidth: 1, borderRadius: 8, paddingHorizontal: 2, paddingVertical: 4, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 },
  transportActionLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.15 },
  studioQuickNav: { minWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, paddingVertical: 6 },
  studioQuickNavItem: { flex: 1, minWidth: 0, minHeight: 40, borderWidth: 1, borderRadius: 8, paddingHorizontal: 2, paddingVertical: 3, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 },
  studioQuickNavLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 7 },
  optionsOverlay: { flex: 1, justifyContent: 'center', padding: 18 },
  optionsCard: { width: '100%', maxWidth: 390, alignSelf: 'center', borderWidth: 1, borderRadius: 14, padding: 15 },
  optionsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
  optionsHeaderCopy: { flex: 1, gap: 4 },
  optionsTitle: { fontFamily: 'Inter_700Bold', fontSize: 14, letterSpacing: 0.9 },
  optionsSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  stopConfirmationCopy: { marginTop: 8, lineHeight: 18 },
  stopConfirmationActions: { flexDirection: 'row', gap: 8, marginTop: 16 },
  confirmationButton: { minHeight: 46, flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 8, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  optionsClose: { width: 42, height: 42, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  quickLinkGrid: { gap: 7 },
  quickLink: { minHeight: 46, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 9 },
  quickLinkLabel: { flex: 1, fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  eyebrow: { fontFamily: 'Inter_600SemiBold', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase' },
  title: { fontFamily: 'Inter_700Bold', fontSize: 30, lineHeight: 36, marginTop: 6 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 21, marginTop: 7, marginBottom: 20 },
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
