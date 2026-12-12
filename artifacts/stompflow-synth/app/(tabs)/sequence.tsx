import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ActionButton, StatusMessage, Stepper, StudioScreen, Tag } from '@/components/StudioUI';
import { DetachablePianoRoll, PianoRollDetachAction } from '@/components/DetachablePianoRoll';
import { RackWorkspace, type RackPaneDefinition } from '@/components/RackWorkspace';
import { FACTORY_PATTERNS, type SequencerTrack } from '@/constants/studio';
import { useStudio } from '@/contexts/StudioContext';
import { startSynthNote, stopSynthNote } from '@/lib/synth-audio';
import { useColors } from '@/hooks/useColors';

function noteToMidi(note: string): number {
  const match = /^([A-G])(#?)(-?\d+)$/.exec(note);
  if (!match) return 60;
  const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = (Number(match[3]) + 1) * 12 + semitones[match[1]] + (match[2] ? 1 : 0);
  return Math.max(0, Math.min(127, midi));
}

export default function SequenceScreen() {
  const { state, update } = useStudio();
  const colors = useColors();
  const [playing, setPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(-1);
  const [pianoRollDetached, setPianoRollDetached] = useState(false);
  const stepRef = useRef(0);
  const tracksRef = useRef(state.tracks);
  tracksRef.current = state.tracks;

  useEffect(() => {
    if (!playing) return;
    const interval = 60000 / state.bpm / 4;
    let timeout: ReturnType<typeof setTimeout>;
    const tick = () => {
      const currentStep = stepRef.current;
      setPlayhead(currentStep);
      tracksRef.current.forEach((track) => {
        const trackStep = track.steps[currentStep % track.length];
        if (trackStep?.on && !track.muted) {
          const midi = noteToMidi(trackStep.note);
          if (startSynthNote(midi, state.activePatch.params, trackStep.velocity / 127 * state.masterVolume / 100 * state.trimGain / 100)) {
            setTimeout(() => stopSynthNote(midi), 150);
          }
        }
      });
      stepRef.current = (currentStep + 1) % 16;
      const swingFactor = state.swing / 100;
      timeout = setTimeout(tick, interval * (currentStep % 2 === 0 ? 1 + swingFactor : 1 - swingFactor));
    };
    timeout = setTimeout(tick, 0);
    return () => clearTimeout(timeout);
  }, [playing, state.bpm, state.swing, state.activePatch.params, state.masterVolume, state.trimGain]);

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
    stepRef.current = 0;
    setPlayhead(-1);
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
              onPress={() => { setPlaying((value) => !value); stepRef.current = 0; setPlayhead(-1); }}
              testID="sequence-transport"
            />
            <ActionButton label="NEXT PATTERN" secondary onPress={selectNextPattern} compact testID="next-pattern" />
          </View>
          <View style={styles.controls}>
            <Stepper label="Tempo" value={state.bpm} min={40} max={240} step={1} suffix=" BPM" onChange={(bpm) => update({ bpm })} testID="sequence-bpm" />
            <Stepper label="Swing" value={state.swing} min={0} max={75} step={1} suffix="%" onChange={(swing) => update({ swing })} testID="sequence-swing" />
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
                return (
                  <Pressable
                    key={`${track.id}-${stepIndex}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${track.name}, step ${stepIndex + 1}, ${active ? 'on' : 'off'}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => patchTrack(trackIndex, (item) => ({
                      ...item,
                      steps: item.steps.map((entry, index) => index === stepIndex ? { ...entry, on: !entry.on } : entry),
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
                    <Text style={[styles.stepLabel, { color: current ? '#07130f' : active ? '#1a0010' : colors.mutedForeground }]}>{String(stepIndex + 1).padStart(2, '0')}</Text>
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
          <StatusMessage>Ready to export this four-track arrangement in a StompFlow `.420` project.</StatusMessage>
          <Text style={[styles.caption, { color: colors.mutedForeground }]}>The export retains each track length, step note, velocity, accent, slide, and probability fields.</Text>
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
  steps: { flexDirection: 'row', gap: 5, paddingVertical: 5 },
  step: { width: 30, height: 36, borderRadius: 7, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepLabel: { fontFamily: 'Inter_700Bold', fontSize: 9 },
  caption: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 9 },
});
