import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ActionButton, StudioScreen, Tag } from '@/components/StudioUI';
import { ParameterSlider } from '@/components/ParameterSlider';
import { RackWorkspace, type RackPaneDefinition } from '@/components/RackWorkspace';
import { useStudio } from '@/contexts/StudioContext';
import { useColors } from '@/hooks/useColors';
import type { FxState, MixerChannelId } from '@/constants/studio';

const CHANNELS: Array<{ id: MixerChannelId; label: string; detail: string; icon: React.ComponentProps<typeof Ionicons>['name'] }> = [
  { id: 'synth', label: 'DW-8000', detail: 'Poly synth', icon: 'musical-notes-outline' },
  { id: 'acid303', label: 'DW-303', detail: 'Mono acid voice', icon: 'pulse-outline' },
  { id: 'kick', label: 'KICK', detail: 'Bass drum voice', icon: 'radio-outline' },
  { id: 'snare', label: 'SNARE', detail: 'Snare voice', icon: 'radio-outline' },
  { id: 'hats', label: 'HATS', detail: 'Closed / open hat', icon: 'radio-outline' },
  { id: 'liveInput', label: 'LIVE INPUT', detail: 'Monitored input', icon: 'mic-outline' },
  { id: 'loopz', label: 'LOOPZ', detail: 'Recorded layers', icon: 'disc-outline' },
];

const FX_CHANNELS: Array<{
  id: 'odEnabled' | 'chorusEnabled' | 'reverbEnabled';
  label: string;
  amount: 'odDrive' | 'chorusRate' | 'reverbDecay';
  amountLabel: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  mix: 'odMix' | 'chorusMix' | 'reverbMix';
}> = [
  { id: 'odEnabled', label: 'OVERDRIVE', amount: 'odDrive', amountLabel: 'Drive', icon: 'flash-outline', mix: 'odMix' },
  { id: 'chorusEnabled', label: 'STEREO CHORUS', amount: 'chorusRate', amountLabel: 'Rate', icon: 'water-outline', mix: 'chorusMix' },
  { id: 'reverbEnabled', label: 'REVERB', amount: 'reverbDecay', amountLabel: 'Decay', icon: 'sparkles-outline', mix: 'reverbMix' },
];

export default function MixerScreen() {
  const { state, update } = useStudio();
  const colors = useColors();
  const { width } = useWindowDimensions();
  const cardWidth = width >= 760 ? '48%' : '100%';
  const updateChannel = (channelId: MixerChannelId, changes: Partial<(typeof state.mixer)[MixerChannelId]>) => {
    update({
      mixer: {
        ...state.mixer,
        [channelId]: { ...state.mixer[channelId], ...changes },
      },
    });
  };
  const updateFx = (key: keyof FxState, value: boolean | number) => {
    update({ fx: { ...state.fx, [key]: value } as FxState });
  };

  const panes: RackPaneDefinition[] = [
    {
      id: 'channels',
      title: 'Channel Strips',
      trailing: <Tag tone="secondary">{CHANNELS.length} SOURCES</Tag>,
      children: (
        <>
          <Text style={[styles.note, { color: colors.mutedForeground }]}>
            Set each source level, mute it, or send it through the shared FX bus or directly to master.
          </Text>
          <View style={styles.channelGrid}>
            {CHANNELS.map((channel) => {
              const settings = state.mixer[channel.id];
              return (
                <View key={channel.id} style={[styles.channelCard, { width: cardWidth, borderColor: colors.border, backgroundColor: colors.background }]}>
                  <View style={styles.channelHeader}>
                    <View style={styles.channelName}>
                      <Ionicons name={channel.icon} size={16} color={colors.secondary} />
                      <View style={styles.channelCopy}>
                        <Text style={[styles.channelLabel, { color: colors.foreground }]}>{channel.label}</Text>
                        <Text style={[styles.channelDetail, { color: colors.mutedForeground }]}>{channel.detail}</Text>
                      </View>
                    </View>
                    <Tag tone={settings.route === 'FX_BUS' ? 'secondary' : 'muted'}>
                      {settings.route === 'FX_BUS' ? 'FX BUS' : 'DIRECT'}
                    </Tag>
                  </View>
                  <ParameterSlider
                    label={`${channel.label} LEVEL`}
                    value={settings.levelPct}
                    min={0}
                    max={100}
                    step={1}
                    layout="stack"
                    onChange={(levelPct) => updateChannel(channel.id, { levelPct })}
                    testID={`mixer-${channel.id}-level`}
                  />
                  <View style={styles.channelActions}>
                    <ActionButton
                      label={settings.muted ? 'UNMUTE' : 'MUTE'}
                      secondary={!settings.muted}
                      compact
                      onPress={() => updateChannel(channel.id, { muted: !settings.muted })}
                      testID={`mixer-${channel.id}-mute`}
                    />
                    <ActionButton
                      label={settings.route === 'FX_BUS' ? 'ROUTE: FX BUS' : 'ROUTE: MASTER'}
                      secondary={settings.route === 'FX_BUS'}
                      compact
                      onPress={() => updateChannel(channel.id, { route: settings.route === 'FX_BUS' ? 'MASTER' : 'FX_BUS' })}
                      testID={`mixer-${channel.id}-route`}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </>
      ),
    },
    {
      id: 'routing',
      title: 'Input & Output Routing',
      trailing: <Tag tone="secondary">{state.busMode.replace('_', ' ')}</Tag>,
      children: (
        <>
          <Text style={[styles.note, { color: colors.mutedForeground }]}>
            Choose the studio input mode. Each channel above independently selects the shared effects bus or a direct master path.
          </Text>
          <View style={styles.busModes}>
            {(['SYNTH_ONLY', 'GUITAR_LINE', 'HYBRID_MIX'] as const).map((mode) => (
              <ActionButton
                key={mode}
                label={mode.replace('_', ' ')}
                secondary={state.busMode === mode}
                compact
                onPress={() => update({ busMode: mode })}
                testID={`mixer-bus-${mode}`}
              />
            ))}
          </View>
          <Text style={[styles.note, { color: colors.mutedForeground }]}>
            Direct channels bypass overdrive, chorus, and reverb. Hardware MIDI continues to use its selected MIDI output and is not changed by audio routing.
          </Text>
        </>
      ),
    },
    {
      id: 'effects',
      title: 'Shared Effects Bus',
      trailing: <Tag tone="secondary">LIVE DSP</Tag>,
      children: (
        <View style={styles.fxList}>
          {FX_CHANNELS.map((effect) => (
            <View key={effect.id} style={[styles.fxCard, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <View style={styles.fxHeader}>
                <View style={styles.channelName}>
                  <Ionicons name={effect.icon} size={16} color={colors.secondary} />
                  <Text style={[styles.channelLabel, { color: colors.foreground }]}>{effect.label}</Text>
                </View>
                <ActionButton
                  label={state.fx[effect.id] ? 'BYPASS' : 'ENABLE'}
                  secondary={!state.fx[effect.id]}
                  compact
                  onPress={() => updateFx(effect.id, !state.fx[effect.id])}
                  testID={`mixer-${effect.id}`}
                />
              </View>
              <View style={styles.fxSliders}>
                <ParameterSlider
                  label={effect.amountLabel.toUpperCase()}
                  value={state.fx[effect.amount]}
                  min={0}
                  max={100}
                  step={1}
                  onChange={(value) => updateFx(effect.amount, value)}
                  testID={`mixer-${effect.amount}`}
                />
                <ParameterSlider
                  label="WET MIX"
                  value={state.fx[effect.mix]}
                  min={0}
                  max={100}
                  step={1}
                  onChange={(value) => updateFx(effect.mix, value)}
                  testID={`mixer-${effect.mix}`}
                />
              </View>
            </View>
          ))}
        </View>
      ),
    },
    {
      id: 'master',
      title: 'Master Output',
      trailing: <Tag>OUTPUT LIMITER</Tag>,
      children: (
        <>
          <View style={styles.fxSliders}>
            <ParameterSlider
              label="MASTER LEVEL"
              value={state.masterVolume}
              min={0}
              max={100}
              step={1}
              onChange={(masterVolume) => update({ masterVolume })}
              testID="mixer-master-level"
            />
            <ParameterSlider
              label="FX BUS TRIM"
              value={state.trimGain}
              min={0}
              max={120}
              step={1}
              onChange={(trimGain) => update({ trimGain })}
              testID="mixer-trim-level"
            />
          </View>
          <Text style={[styles.note, { color: colors.mutedForeground }]}>
            All local audio feeds the master limiter. These mix settings are saved with local sessions and exported `.420` projects.
          </Text>
        </>
      ),
    },
  ];

  return (
    <StudioScreen eyebrow="STOMPFLOW / MIX BUS" title="Mixer" subtitle="Balance the synth, 303, drums, live input, and LOOPZ; route each source through effects or directly to master.">
      <RackWorkspace workspaceId="mixer" panes={panes} />
    </StudioScreen>
  );
}

const styles = StyleSheet.create({
  note: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 8, marginBottom: 10 },
  channelGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  channelCard: { minWidth: 0, borderWidth: 1, borderRadius: 10, padding: 12, gap: 10 },
  channelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  channelName: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0, flexShrink: 1 },
  channelCopy: { minWidth: 0, flexShrink: 1 },
  channelLabel: { fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 0.45 },
  channelDetail: { fontFamily: 'Inter_400Regular', fontSize: 10, marginTop: 2 },
  channelActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  busModes: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 6 },
  fxList: { gap: 9, marginTop: 8 },
  fxCard: { borderWidth: 1, borderRadius: 9, padding: 12, gap: 10 },
  fxHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  fxSliders: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 8 },
});
