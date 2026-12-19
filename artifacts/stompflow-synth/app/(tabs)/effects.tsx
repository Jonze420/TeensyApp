import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ActionButton, Stepper, StudioScreen, Tag } from '@/components/StudioUI';
import { RackWorkspace, type RackPaneDefinition } from '@/components/RackWorkspace';
import { OutputMonitor } from '@/components/OutputMonitor';
import { useAudioEngine } from '@/contexts/AudioEngineContext';
import { useStudio } from '@/contexts/StudioContext';
import { useColors } from '@/hooks/useColors';

export default function EffectsScreen() {
  const { state, update } = useStudio();
  const router = useRouter();
  const audio = useAudioEngine();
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
  const rackPanes: RackPaneDefinition[] = [
    {
      id: 'input-bus',
      title: 'Input Bus & Master',
      trailing: <Tag tone="secondary">{state.busMode.replace('_', ' ')}</Tag>,
      children: (
        <>
          <OutputMonitor />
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
           <Text style={[styles.note, { color: colors.mutedForeground }]}>Synth and live input share Trim → Overdrive → Stereo Chorus → Reverb → Master → Output Limiter. Changes apply to the live signal and stay in the `.420` project.</Text>
        </>
      ),
    },
    {
      id: 'live-input',
      title: 'Live Input & Audio Engine',
      trailing: <Tag tone={audio.inputEnabled ? 'secondary' : 'muted'}>{audio.inputEnabled ? 'INPUT ACTIVE' : 'INPUT OFF'}</Tag>,
      children: (
        <>
          <View style={styles.busRow}>
            <ActionButton
              label={audio.inputEnabled ? 'STOP LIVE INPUT' : 'ENABLE LIVE INPUT'}
              icon={<Ionicons name={audio.inputEnabled ? 'stop' : 'mic-outline'} size={15} color={colors.primary} />}
              onPress={() => { void (audio.inputEnabled ? audio.disableInput() : audio.enableInput()); }}
              testID="live-input-toggle"
            />
            <ActionButton
              label={audio.monitoring ? 'MONITOR ON' : 'MONITOR OFF'}
              icon={<Ionicons name={audio.monitoring ? 'volume-high-outline' : 'volume-mute-outline'} size={15} color={colors.secondary} />}
              secondary
              disabled={!audio.inputEnabled || state.busMode === 'SYNTH_ONLY'}
              onPress={() => audio.setMonitoring(!audio.monitoring)}
              testID="input-monitor-toggle"
            />
          </View>
          <Text style={[styles.note, { color: colors.mutedForeground }]}>
            Live input routes in GUITAR_LINE or HYBRID_MIX. Input permission is requested only when enabled; monitoring starts off. Use headphones before monitoring.
          </Text>
          <Text style={[styles.engineStatus, { color: audio.status === 'error' ? colors.destructive : colors.secondary }]} accessibilityLiveRegion="polite">
            {audio.message ?? (audio.status === 'idle' ? 'Audio starts when you play a note or enable input.' : 'Real-time audio engine ready.')}
          </Text>
          {audio.inputEnabled ? (
            <View style={styles.inputList}>
              <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>AUDIO INPUT</Text>
              <View style={styles.busRow}>
                {[{ id: 'default', label: 'SYSTEM DEFAULT' }, ...audio.inputs.map((device) => ({ id: device.id, label: device.label }))].map((device, index) => (
                  <ActionButton
                    key={`${device.id}-${index}`}
                    label={device.label}
                    secondary={audio.selectedInputId === device.id}
                    onPress={() => { void audio.chooseInput(device.id); }}
                    testID={`audio-input-${index}`}
                  />
                ))}
                <ActionButton label="REFRESH INPUTS" secondary onPress={() => { void audio.refreshInputs(); }} testID="refresh-audio-inputs" />
              </View>
            </View>
          ) : null}
        </>
      ),
    },
    ...pedals.map((pedal): RackPaneDefinition => ({
      id: pedal.key,
      title: pedal.title,
      leading: <Ionicons name={pedal.key === 'odEnabled' ? 'flash-outline' : pedal.key === 'chorusEnabled' ? 'water-outline' : 'sparkles-outline'} size={18} color={colors.primary} />,
      trailing: <Tag tone={state.fx[pedal.key] ? 'secondary' : 'muted'}>{state.fx[pedal.key] ? 'ACTIVE' : 'BYPASSED'}</Tag>,
      children: (
        <>
          <View style={styles.controls}>
            <Stepper label={pedal.label} value={state.fx[pedal.amount]} min={0} max={pedal.amountMax} step={2} suffix="%" onChange={(value) => setFx(pedal.amount, value)} testID={`${pedal.key}-amount`} />
            <Stepper label="Wet mix" value={state.fx[pedal.mix]} min={0} max={100} step={2} suffix="%" onChange={(value) => setFx(pedal.mix, value)} testID={`${pedal.key}-mix`} />
          </View>
          <ActionButton label={state.fx[pedal.key] ? 'BYPASS PEDAL' : 'ENGAGE PEDAL'} onPress={() => toggle(pedal.key)} secondary={!state.fx[pedal.key]} compact testID={`toggle-${pedal.key}`} />
        </>
      ),
    })),
    {
      id: 'loopz-session',
      title: 'LOOPZ Looper',
      trailing: <Tag tone="secondary">LOOPZ READY</Tag>,
      children: (
        <>
          <Text style={[styles.note, { color: colors.mutedForeground }]}>Record, overdub, and arrange LOOPZ layers in the dedicated workspace. Loop audio uses the shared pedalboard and exports inside `.420` files.</Text>
          <ActionButton
            label="OPEN LOOPZ WORKSPACE"
            icon={<Ionicons name="disc-outline" size={15} color={colors.primary} />}
            secondary
            onPress={() => router.push('/loopz')}
            testID="open-loopz-workspace"
          />
        </>
      ),
    },
  ];

  return (
    <StudioScreen eyebrow="STOMPFLOW / SIGNAL PATH" title="Pedalboard" subtitle="Tune the shared mix and effect chain saved with each StompFlow project.">
      <RackWorkspace workspaceId="effects" panes={rackPanes} />
    </StudioScreen>
  );
}

const styles = StyleSheet.create({
  busRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 14 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  engineStatus: { fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 18, marginTop: 12 },
  inputList: { marginTop: 12 },
  inputLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 0.8, marginBottom: 7 },
  note: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 12 },
});
