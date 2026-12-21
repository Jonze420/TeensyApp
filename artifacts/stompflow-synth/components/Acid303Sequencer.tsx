import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { PatternStep, SequencerTrack } from '@/constants/studio';
import { ActionButton, StatusMessage } from '@/components/StudioUI';
import { ParameterSlider } from '@/components/ParameterSlider';
import { midiToNote, noteToMidi } from '@/lib/midi-notes';
import { useColors } from '@/hooks/useColors';

type Acid303SequencerProps = {
  track: SequencerTrack;
  playing: boolean;
  playhead: number;
  onChange: (track: SequencerTrack) => void;
};

export function Acid303Sequencer({ track, playing, playhead, onChange }: Acid303SequencerProps) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const [selectedStep, setSelectedStep] = useState(0);
  const [gridWidth, setGridWidth] = useState(0);
  const columns = width < 620 ? 8 : 16;
  const gap = 6;
  const stepWidth = gridWidth > 0
    ? Math.min(68, Math.max(34, (gridWidth - gap * (columns - 1)) / columns))
    : 36;
  const activeSelectedStep = Math.min(selectedStep, track.length - 1);
  const step = track.steps[activeSelectedStep] ?? {
    on: false,
    note: 'C2',
    velocity: 96,
    accent: false,
    slide: false,
    probability: 100,
  };

  const updateStep = (changes: Partial<PatternStep>) => {
    onChange({
      ...track,
      steps: track.steps.map((current, index) => index === activeSelectedStep ? { ...current, ...changes } : current),
    });
  };

  const updateLength = (length: number) => {
    onChange({ ...track, length });
    if (selectedStep >= length) setSelectedStep(length - 1);
  };

  return (
    <View style={styles.container}>
      <StatusMessage>One mono 303 line · independent kick, snare, and hat voices stay on their own channels.</StatusMessage>
      <View style={styles.controls}>
        <ParameterSlider
          label="PATTERN LENGTH"
          value={track.length}
          min={4}
          max={16}
          step={1}
          onChange={updateLength}
          testID="303-pattern-length"
        />
        <ParameterSlider
          label="STEP NOTE"
          value={noteToMidi(step.note)}
          min={36}
          max={72}
          step={1}
          formatValue={(value) => midiToNote(value)}
          onChange={(value) => updateStep({ note: midiToNote(value) })}
          testID="303-step-note"
        />
      </View>

      <View
        onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}
        style={styles.stepGrid}
        accessibilityLabel="DW-303 16-step pattern"
      >
        {track.steps.slice(0, track.length).map((item, index) => {
          const selected = activeSelectedStep === index;
          const current = playing && playhead % track.length === index;
          const markers = [item.accent ? 'A' : '', item.slide ? 'S' : ''].filter(Boolean).join(' ');
          const description = `${item.on ? item.note : 'rest'}${item.accent ? ', accent' : ''}${item.slide ? ', slide' : ''}`;
          return (
            <Pressable
              key={`303-step-${index + 1}`}
              accessibilityRole="button"
              accessibilityLabel={`303 step ${index + 1}, ${description}`}
              accessibilityState={{ selected, checked: item.on }}
              onPress={() => setSelectedStep(index)}
              style={({ pressed }) => [
                styles.step,
                {
                  width: stepWidth,
                  borderColor: selected ? colors.primary : current ? colors.secondary : colors.border,
                  backgroundColor: current ? colors.secondary : item.on ? colors.accent : colors.muted,
                  opacity: pressed ? 0.76 : 1,
                },
              ]}
              testID={`303-step-${index + 1}`}
            >
              <Text style={[styles.stepIndex, { color: current ? colors.primaryForeground : colors.mutedForeground }]}>
                {String(index + 1).padStart(2, '0')}
              </Text>
              <Text numberOfLines={1} style={[styles.stepNote, { color: current ? colors.primaryForeground : colors.foreground }]}>
                {item.on ? item.note : 'REST'}
              </Text>
              <Text style={[styles.markers, { color: current ? colors.primaryForeground : colors.primary }]}>{markers || '·'}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.editorHeader}>
        <Text style={[styles.editorTitle, { color: colors.foreground }]}>
          STEP {String(activeSelectedStep + 1).padStart(2, '0')} · {step.on ? step.note : 'REST'}
        </Text>
        <Text style={[styles.editorHint, { color: colors.mutedForeground }]}>A = ACCENT · S = SLIDE TO NEXT</Text>
      </View>
      <View style={styles.actions}>
        <ActionButton
          label={step.on ? 'NOTE ON' : 'REST'}
          secondary={step.on}
          compact
          onPress={() => updateStep({ on: !step.on })}
          testID="303-step-gate"
        />
        <ActionButton
          label={step.accent ? 'ACCENT ON' : 'ACCENT OFF'}
          secondary={step.accent}
          compact
          onPress={() => updateStep({ accent: !step.accent })}
          testID="303-step-accent"
        />
        <ActionButton
          label={step.slide ? 'SLIDE ON' : 'SLIDE OFF'}
          secondary={step.slide}
          compact
          onPress={() => updateStep({ slide: !step.slide })}
          testID="303-step-slide"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 4 },
  stepGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: 6 },
  step: { minHeight: 58, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2, paddingVertical: 4 },
  stepIndex: { fontFamily: 'Inter_700Bold', fontSize: 8 },
  stepNote: { fontFamily: 'Inter_600SemiBold', fontSize: 9 },
  markers: { minHeight: 11, fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1 },
  editorHeader: { gap: 4, marginTop: 2 },
  editorTitle: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  editorHint: { fontFamily: 'Inter_500Medium', fontSize: 9, letterSpacing: 0.45 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
});
