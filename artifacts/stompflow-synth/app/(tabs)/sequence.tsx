import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ActionButton, StatusMessage, Stepper, StudioScreen, Tag } from '@/components/StudioUI';
import { DetachablePianoRoll, PianoRollDetachAction } from '@/components/DetachablePianoRoll';
import { RackWorkspace, type RackPaneDefinition } from '@/components/RackWorkspace';
import { editPatternStep, FACTORY_PATTERNS, type SequencerEditMode, type SequencerTrack } from '@/constants/studio';
import { useStudio } from '@/contexts/StudioContext';
import { useMidi } from '@/contexts/MidiContext';
import { useTransport } from '@/contexts/TransportContext';
import { useColors } from '@/hooks/useColors';

export default function SequenceScreen() {
  const { state, update } = useStudio();
  const midi = useMidi();
  const colors = useColors();
  const { playing, playhead, externalClockActive, toggle: togglePlayback, reset } = useTransport();
  const [pianoRollDetached, setPianoRollDetached] = useState(false);
  const [editMode, setEditMode] = useState<SequencerEditMode>('gate');

  const patchTrack = (trackIndex: number, change: (track: SequencerTrack) => SequencerTrack) => {
    update({ tracks: state.tracks.map((track, index) => index === trackIndex ? change(track) : track) });
  };

  const loadPattern = (patternId: string) => {
    const pattern = [...FACTORY_PATTERNS, ...state.userPatterns].find((item) => item.id === patternId);
    if (!pattern) return;
    update({
      activePatternId: pattern.id,
      activePatternName: pattern.name,
      bpm: pattern.bpm,
      swing: pattern.swing,
      tracks: pattern.tracks.map((track) => ({ ...track, steps: track.steps.map((step) => ({ ...step })) })),
    });
    reset();
  };

  const selectNextPattern = () => {
    const patterns = [...FACTORY_PATTERNS, ...state.userPatterns];
    const index = patterns.findIndex((item) => item.id === state.activePatternId);
    loadPattern(patterns[(index + 1) % patterns.length]?.id ?? FACTORY_PATTERNS[0].id);
  };

  const rackPanes: RackPaneDefinition[] = [
    {
      id: 'arrangement',
      title: 'Arrangement & Transport',
      trailing: <Tag tone="secondary">{state.activePatternName}</Tag>,
      children: (
        <>
          <View style={styles.transport}>
            <ActionButton
              label={playing ? 'STOP' : 'PLAY'}
              onPress={togglePlayback}
              testID="sequence-transport"
            />
            <ActionButton label="NEXT PATTERN" secondary onPress={selectNextPattern} compact testID="next-pattern" />
          </View>
          <View style={styles.controls}>
            <Stepper label="Tempo" value={state.bpm} min={40} max={240} step={1} suffix=" BPM" onChange={(bpm) => update({ bpm })} testID="sequence-bpm" />
            <Stepper label="Swing" value={state.swing} min={0} max={75} step={1} suffix="%" onChange={(swing) => update({ swing })} testID="sequence-swing" />
          </View>
          <Text style={[styles.caption, styles.editModeHeading, { color: colors.mutedForeground }]}>STEP EDIT MODE</Text>
          <View style={styles.editModes}>
            {([
              { value: 'gate', label: 'GATE' },
              { value: 'accent', label: 'ACCENT' },
              { value: 'slide', label: 'SLIDE' },
            ] as const).map((mode) => (
              <ActionButton
                key={mode.value}
                label={mode.label}
                compact
                secondary={editMode === mode.value}
                onPress={() => setEditMode(mode.value)}
                testID={`sequence-edit-mode-${mode.value}`}
              />
            ))}
          </View>
          <Text style={[styles.caption, { color: colors.mutedForeground }]}>16th-note grid · independent track lengths · swing {state.swing}%</Text>
        </>
      ),
    },
    {
      id: 'piano-roll',
      title: 'Piano Roll',
      trailing: <Tag tone="secondary">NOTE EDITOR</Tag>,
      actions: <PianoRollDetachAction detached={pianoRollDetached} onPress={() => setPianoRollDetached((value) => !value)} />,
      children: <DetachablePianoRoll detached={pianoRollDetached} onDetachedChange={setPianoRollDetached} playing={playing} playhead={playhead} />,
    },
    ...state.tracks.map((track, trackIndex): RackPaneDefinition => ({
      id: `track-${trackIndex + 1}`,
      title: track.name,
      trailing: <Tag tone={track.muted ? 'muted' : 'secondary'}>{track.length} STEPS</Tag>,
      children: (
        <>
          <View style={styles.trackControls}>
            <Stepper
              label="Loop length"
              value={track.length}
              min={4}
              max={16}
              step={1}
              onChange={(length) => patchTrack(trackIndex, (item) => ({ ...item, length }))}
              testID={`track-${trackIndex + 1}-length`}
            />
            <ActionButton
              label={track.muted ? 'UNMUTE' : 'MUTE'}
              compact
              secondary={track.muted}
              onPress={() => patchTrack(trackIndex, (item) => ({ ...item, muted: !item.muted }))}
              testID={`track-${trackIndex + 1}-mute`}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator accessibilityLabel={`${track.name} step controls`}>
            <View style={styles.steps}>
              {track.steps.slice(0, track.length).map((step, stepIndex) => {
                const active = step.on;
                const current = playing && playhead % track.length === stepIndex;
                const marks = [step.accent ? 'ACCENT' : '', step.slide ? 'SLIDE' : ''].filter(Boolean).join(', ');
                return (
                  <Pressable
                    key={`${track.id}-${stepIndex}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${track.name}, step ${stepIndex + 1}, ${active ? 'gate on' : 'gate off'}${marks ? `, ${marks}` : ''}; edit ${editMode}`}
                    accessibilityState={{ selected: active, checked: editMode === 'accent' ? step.accent : editMode === 'slide' ? step.slide : active }}
                    onPress={() => patchTrack(trackIndex, (item) => ({
                      ...item,
                      steps: item.steps.map((entry, index) => index === stepIndex ? editPatternStep(entry, editMode) : entry),
                    }))}
                    style={[
                      styles.step,
                      {
                        backgroundColor: current ? colors.secondary : active ? colors.primary : colors.muted,
                        borderColor: current ? colors.secondary : active ? colors.primary : colors.border,
                        opacity: track.muted ? 0.42 : 1,
                      },
                    ]}
                    testID={`track-${trackIndex + 1}-step-${stepIndex + 1}`}
                  >
                    <Text style={[styles.stepLabel, { color: current ? colors.secondaryForeground : active ? colors.primaryForeground : colors.mutedForeground }]}>{String(stepIndex + 1).padStart(2, '0')}</Text>
                    {marks ? <Text style={[styles.stepMarks, { color: current ? colors.secondaryForeground : active ? colors.primaryForeground : colors.secondary }]}>{step.accent ? 'A' : ''}{step.slide ? 'S' : ''}</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </>
      ),
    })),
    {
      id: 'compatibility',
      title: 'Clock & Compatibility',
      trailing: <Tag>24 PPQN</Tag>,
      children: (
        <>
          <StatusMessage>
            {externalClockActive
              ? 'Following incoming 24 PPQN MIDI clock.'
              : midi.isConnected
                ? 'Play sends MIDI Start, 24 PPQN clock, sequencer notes, and MIDI Stop.'
                : 'Connect MIDI hardware to send or receive 24 PPQN clock and transport.'}
          </StatusMessage>
          <Text style={[styles.caption, { color: colors.mutedForeground }]}>The `.420` export retains each track length, step note, velocity, accent, slide, and probability fields.</Text>
        </>
      ),
    },
  ];

  return (
    <StudioScreen eyebrow="JAMFLOW AD-202 / 24 PPQN" title="Sequencer" subtitle="Four tracks can loop at different lengths and stay bundled with the active synth patch.">
      <RackWorkspace workspaceId="sequence" panes={rackPanes} />
    </StudioScreen>
  );
}

const styles = StyleSheet.create({
  transport: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 14 },
  controls: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', marginTop: 10 },
  trackControls: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 8, marginBottom: 10 },
  editModeHeading: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.8 },
  editModes: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 5 },
  steps: { flexDirection: 'row', gap: 5, paddingVertical: 5 },
  step: { width: 36, height: 44, borderRadius: 7, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 1 },
  stepLabel: { fontFamily: 'Inter_700Bold', fontSize: 9 },
  stepMarks: { fontFamily: 'Inter_700Bold', fontSize: 7, letterSpacing: 0.5 },
  caption: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 9 },
});
