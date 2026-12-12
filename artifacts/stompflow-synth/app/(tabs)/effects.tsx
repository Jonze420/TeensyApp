import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ActionButton, Panel, SectionTitle, Stepper, StudioScreen, Tag } from '@/components/StudioUI';
import { useStudio } from '@/contexts/StudioContext';
import { useColors } from '@/hooks/useColors';

export default function EffectsScreen() {
  const { state, update } = useStudio();
  const colors = useColors();
  const toggle = (key: 'odEnabled' | 'chorusEnabled' | 'reverbEnabled') => {
    update({ fx: { ...state.fx, [key]: !state.fx[key] } });
  };
  const setFx = (key: keyof typeof state.fx, value: number) => {
    update({ fx: { ...state.fx, [key]: value } });
  };
  const pedals = [
    { title: 'OVERDRIVE', key: 'odEnabled' as const, amount: 'odDrive' as const, mix: 'odMix' as const, label: 'Drive', amountMax: 100 },
    { title: 'CHORUS', key: 'chorusEnabled' as const, amount: 'chorusRate' as const, mix: 'chorusMix' as const, label: 'Rate', amountMax: 100 },
    { title: 'REVERB', key: 'reverbEnabled' as const, amount: 'reverbDecay' as const, mix: 'reverbMix' as const, label: 'Decay', amountMax: 100 },
  ];
  return (
    <StudioScreen eyebrow="STOMPFLOW / SIGNAL PATH" title="Pedalboard" subtitle="Tune the shared mix and effect chain saved with each StompFlow project.">
      <Panel>
        <SectionTitle>Input bus <Tag tone="secondary">{state.busMode.replace('_', ' ')}</Tag></SectionTitle>
        <View style={styles.busRow}>
          {(['SYNTH_ONLY', 'GUITAR_LINE', 'HYBRID_MIX'] as const).map((mode) => (
            <ActionButton
              key={mode}
              label={mode.replace('_', ' ')}
              secondary={state.busMode === mode}
              compact
              onPress={() => update({ busMode: mode })}
              testID={`bus-${mode}`}
            />
          ))}
        </View>
        <View style={styles.controls}>
          <Stepper label="Master" value={state.masterVolume} min={0} max={100} step={5} suffix="%" onChange={(masterVolume) => update({ masterVolume })} testID="master-volume" />
          <Stepper label="Trim gain" value={state.trimGain} min={0} max={120} step={5} suffix="%" onChange={(trimGain) => update({ trimGain })} testID="trim-gain" />
        </View>
        <Text style={[styles.note, { color: colors.mutedForeground }]}>A soft output limiter is included in the exported `.420` pedalboard state. External guitar input and the StompFlow pedalboard are not routed through this mobile audition engine.</Text>
      </Panel>
      {pedals.map((pedal) => (
        <Panel key={pedal.key}>
          <SectionTitle trailing={<Tag tone={state.fx[pedal.key] ? 'secondary' : 'muted'}>{state.fx[pedal.key] ? 'ACTIVE' : 'BYPASSED'}</Tag>}>
            <View style={styles.titleWithIcon}>
              <Ionicons name={pedal.key === 'odEnabled' ? 'flash-outline' : pedal.key === 'chorusEnabled' ? 'water-outline' : 'sparkles-outline'} size={18} color={colors.primary} />
              <Text style={[styles.pedalTitle, { color: colors.foreground }]}>{pedal.title}</Text>
            </View>
          </SectionTitle>
          <View style={styles.controls}>
            <Stepper label={pedal.label} value={state.fx[pedal.amount]} min={0} max={pedal.amountMax} step={2} suffix="%" onChange={(value) => setFx(pedal.amount, value)} testID={`${pedal.key}-amount`} />
            <Stepper label="Wet mix" value={state.fx[pedal.mix]} min={0} max={100} step={2} suffix="%" onChange={(value) => setFx(pedal.mix, value)} testID={`${pedal.key}-mix`} />
          </View>
          <ActionButton label={state.fx[pedal.key] ? 'BYPASS PEDAL' : 'ENGAGE PEDAL'} onPress={() => toggle(pedal.key)} secondary={!state.fx[pedal.key]} compact testID={`toggle-${pedal.key}`} />
        </Panel>
      ))}
      <Panel style={styles.loopzPanel}>
        <SectionTitle trailing={<Tag tone="secondary">LOOPZ READY</Tag>}>LOOPZ session</SectionTitle>
        <View style={styles.controls}>
          <Stepper label="Loop bars" value={state.loopzBars} min={1} max={16} step={1} onChange={(loopzBars) => update({ loopzBars })} testID="loopz-bars" />
          <Stepper label="Playback level" value={state.loopzLevel} min={0} max={100} step={5} suffix="%" onChange={(loopzLevel) => update({ loopzLevel })} testID="loopz-level" />
        </View>
        <Text style={[styles.note, { color: colors.mutedForeground }]}>The project stores LOOPZ bar and playback-level metadata. Audio-loop capture is not included in this build.</Text>
      </Panel>
    </StudioScreen>
  );
}

const styles = StyleSheet.create({
  busRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 14 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  note: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 12 },
  titleWithIcon: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pedalTitle: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  loopzPanel: { marginBottom: 4 },
});
