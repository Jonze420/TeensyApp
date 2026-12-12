import React, { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useTransport } from '@/contexts/TransportContext';
import { useColors } from '@/hooks/useColors';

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
  const transport = useTransport();
  const header = (
    <>
      <View style={[styles.masterTransport, { borderColor: colors.border, backgroundColor: colors.card }, !scrollable && styles.fixedMasterTransport]}>
        <View style={styles.masterTransportCopy}>
          <Text style={[styles.masterTransportLabel, { color: colors.mutedForeground }]}>MASTER TRANSPORT</Text>
          <Text style={[styles.masterTransportState, { color: transport.playing ? colors.primary : colors.mutedForeground }]}>
            {transport.playing ? (transport.externalClockActive ? 'EXT CLOCK' : 'PLAYING') : 'STOPPED'}
          </Text>
        </View>
        <View style={styles.masterTransportActions}>
          <ActionButton
            label="PLAY"
            icon={<Ionicons name="play" size={13} color={colors.primary} />}
            disabled={transport.playing && !transport.externalClockActive}
            onPress={transport.play}
            testID="master-play"
          />
          <ActionButton
            label="STOP"
            icon={<Ionicons name="stop" size={13} color={colors.destructive} />}
            destructive
            onPress={transport.stop}
            testID="master-stop"
          />
        </View>
      </View>
      <Text style={[styles.eyebrow, { color: colors.secondary }]}>{eyebrow}</Text>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.foreground }]}>{title}</Text>
      {subtitle ? <Text style={[styles.subtitle, { color: colors.mutedForeground }, !scrollable && styles.fixedSubtitle]}>{subtitle}</Text> : null}
    </>
  );
  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.background }]}>
      {scrollable ? (
        <KeyboardAwareScrollViewCompat
          style={styles.scroll}
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingTop: Platform.OS === 'web' ? Math.max(67, insets.top) : 16,
            paddingBottom: Platform.OS === 'web' ? 118 : Math.max(98, insets.bottom + 20),
          }}
          keyboardShouldPersistTaps="handled"
          bottomOffset={24}
          showsVerticalScrollIndicator={false}
        >
          {header}
          {children}
        </KeyboardAwareScrollViewCompat>
      ) : (
        <View style={{
          flex: 1,
          minHeight: 0,
          paddingHorizontal: 18,
          paddingTop: Platform.OS === 'web' ? Math.max(67, insets.top) : 12,
          paddingBottom: Platform.OS === 'web' ? 88 : Math.max(84, insets.bottom + 10),
        }}>
          {header}
          <View style={styles.fixedBody}>{children}</View>
        </View>
      )}
    </SafeAreaView>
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
  scroll: { flex: 1 },
  fixedBody: { flex: 1, minHeight: 0 },
  fixedMasterTransport: { marginBottom: 9 },
  fixedSubtitle: { marginBottom: 9, fontSize: 12, lineHeight: 17 },
  masterTransport: { minHeight: 62, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 18 },
  masterTransportCopy: { flex: 1, minWidth: 80 },
  masterTransportLabel: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.1 },
  masterTransportState: { fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 0.7, marginTop: 3 },
  masterTransportActions: { flexDirection: 'row', alignItems: 'center', gap: 7 },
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
