import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ActionButton, SectionTitle, Stepper, StudioScreen, Tag } from '@/components/StudioUI';
import { RackWorkspace, type RackPaneDefinition } from '@/components/RackWorkspace';
import { HardwareMidiPanel } from '@/components/HardwareMidiPanel';
import { useMidi } from '@/contexts/MidiContext';
import { useStudio } from '@/contexts/StudioContext';
import { setPerformanceWheels, startSynthNote, stopSynthNote } from '@/lib/synth-audio';
import { useColors } from '@/hooks/useColors';
import { PerformanceWheel } from '@/components/PerformanceWheel';
import type { ModWheelTarget, PitchWheelTarget, SynthParams } from '@/constants/studio';

const CHROMATIC_NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

type ParameterControl = {
  key: keyof SynthParams;
  label: string;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  scale?: number;
  decimals?: number;
};

const PARAMETER_SECTIONS: Array<{ title: string; controls: ParameterControl[] }> = [
  {
    title: 'OSCILLATORS · DWGS',
    controls: [
      { key: 'osc1Wave', label: 'OSC 1 WAVE', min: 1, max: 16, step: 1 },
      { key: 'osc2Wave', label: 'OSC 2 WAVE', min: 1, max: 16, step: 1 },
      { key: 'osc2Interval', label: 'OSC 2 INTERVAL', min: -24, max: 24, step: 1, suffix: ' st' },
      { key: 'osc2Detune', label: 'OSC 2 DETUNE', min: -50, max: 50, step: 1, suffix: ' ct' },
      { key: 'oscMix', label: 'OSC BLEND', min: 0, max: 100, step: 5, suffix: '%', scale: 100 },
      { key: 'noiseLevel', label: 'NOISE', min: -60, max: 0, step: 2, suffix: ' dB' },
    ],
  },
  {
    title: 'FILTER · ENVELOPE',
    controls: [
      { key: 'cutoff', label: 'CUTOFF', min: 40, max: 12_000, step: 100, suffix: ' Hz' },
      { key: 'resonance', label: 'RESONANCE', min: 0, max: 15, step: 0.5, decimals: 1 },
      { key: 'filterEnvAmount', label: 'FILTER ENV', min: -12, max: 12, step: 0.5, suffix: ' st', decimals: 1 },
      { key: 'filterAttack', label: 'FILTER ATTACK', min: 0.005, max: 3, step: 0.05, suffix: ' s', decimals: 3 },
      { key: 'filterDecay', label: 'FILTER DECAY', min: 0.01, max: 4, step: 0.05, suffix: ' s', decimals: 2 },
      { key: 'filterSustain', label: 'FILTER SUSTAIN', min: 0, max: 100, step: 5, suffix: '%', scale: 100 },
      { key: 'filterRelease', label: 'FILTER RELEASE', min: 0.01, max: 4, step: 0.05, suffix: ' s', decimals: 2 },
    ],
  },
  {
    title: 'AMPLIFIER ENVELOPE',
    controls: [
      { key: 'ampAttack', label: 'AMP ATTACK', min: 0.005, max: 3, step: 0.05, suffix: ' s', decimals: 3 },
      { key: 'ampDecay', label: 'AMP DECAY', min: 0.01, max: 4, step: 0.05, suffix: ' s', decimals: 2 },
      { key: 'ampSustain', label: 'AMP SUSTAIN', min: 0, max: 100, step: 5, suffix: '%', scale: 100 },
      { key: 'ampRelease', label: 'AMP RELEASE', min: 0.01, max: 4, step: 0.05, suffix: ' s', decimals: 2 },
    ],
  },
  {
    title: 'MODULATION GENERATOR',
    controls: [
      { key: 'mgFreq', label: 'LFO RATE', min: 0, max: 20, step: 0.1, suffix: ' Hz', decimals: 1 },
      { key: 'mgPitchDepth', label: 'PITCH DEPTH', min: 0, max: 100, step: 1, suffix: ' ct' },
      { key: 'mgFilterDepth', label: 'FILTER DEPTH', min: 0, max: 4_000, step: 50, suffix: ' Hz' },
    ],
  },
  {
    title: 'VOICE DELAY',
    controls: [
      { key: 'delayTime', label: 'TIME', min: 0, max: 1.2, step: 0.01, suffix: ' s', decimals: 2 },
      { key: 'delayFeedback', label: 'FEEDBACK', min: 0, max: 80, step: 5, suffix: '%', scale: 100 },
      { key: 'delayMix', label: 'WET MIX', min: 0, max: 100, step: 5, suffix: '%', scale: 100 },
    ],
  },
];

const PITCH_WHEEL_OPTIONS: Array<{ value: PitchWheelTarget; label: string }> = [
  { value: 'pitch_bend', label: 'PITCH BEND' },
  { value: 'osc2_tune', label: 'OSC 2 TUNE' },
  { value: 'filter_cutoff', label: 'FILTER CUTOFF' },
];

const MOD_WHEEL_OPTIONS: Array<{ value: ModWheelTarget; label: string }> = [
  { value: 'lfo_pitch', label: 'LFO PITCH' },
  { value: 'lfo_filter', label: 'LFO FILTER' },
  { value: 'filter_cutoff', label: 'FILTER CUTOFF' },
  { value: 'resonance', label: 'RESONANCE' },
  { value: 'delay_mix', label: 'DELAY MIX' },
];

export default function InstrumentScreen() {
  const { state, update, selectPatch, factoryPatches } = useStudio();
  const midi = useMidi();
  const colors = useColors();
  const [octave, setOctave] = useState(0);
  const [voicePickerOpen, setVoicePickerOpen] = useState(false);
  const [pitchWheelValue, setPitchWheelValue] = useState(0.5);
  const [modWheelValue, setModWheelValue] = useState(0);
  const [wheelMenu, setWheelMenu] = useState<'pitch' | 'modulation' | null>(null);
  const voicePreviewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heldArpNotes = React.useRef<number[]>([]);
  const arpStep = React.useRef(0);
  const arpDirection = React.useRef(1);
  const activeArpNote = React.useRef<number | null>(null);
  const wheelMidiSentAt = useRef(0);
  const patches = [...factoryPatches, ...state.userPatches];
  const currentParams = state.activePatch.params;
  const currentParamsRef = useRef(currentParams);
  currentParamsRef.current = currentParams;
  useEffect(() => {
    setPerformanceWheels({
      pitchValue: pitchWheelValue,
      modulationValue: modWheelValue,
      bendRange: state.bendRange,
      assignments: state.wheelAssignments,
    });
  }, [pitchWheelValue, modWheelValue, state.bendRange, state.wheelAssignments]);

  const sendWheelMessage = (message: number[], force = false) => {
    const now = Date.now();
    if (!force && now - wheelMidiSentAt.current < 24) return;
    wheelMidiSentAt.current = now;
    void midi.sendMidiMessage(message);
  };
  const sendExternalBendRange = async (semitones: number) => {
    const rpnMessages = [
      [0xb0, 101, 0],
      [0xb0, 100, 0],
      [0xb0, 6, semitones],
      [0xb0, 38, 0],
      [0xb0, 101, 127],
      [0xb0, 100, 127],
    ];
    for (const message of rpnMessages) await midi.sendMidiMessage(message);
  };
  const sendPitchWheel = (value: number, force = false) => {
    setPitchWheelValue(value);
    const target = state.wheelAssignments.pitch;
    const raw = Math.max(0, Math.min(16_383, Math.round(8_192 + (value - 0.5) * 16_382)));
    if (target === 'pitch_bend') {
      sendWheelMessage([0xe0, raw & 0x7f, (raw >> 7) & 0x7f], force);
    } else if (target === 'filter_cutoff') {
      const bend = 2 ** (((value - 0.5) * 2 * state.bendRange) / 12);
      const cutoff = Math.max(40, Math.min(12_000, currentParamsRef.current.cutoff * bend));
      if (force || Date.now() - wheelMidiSentAt.current >= 24) {
        wheelMidiSentAt.current = Date.now();
        midi.sendParameter('cutoff', cutoff);
      }
    } else {
      const centered = Math.max(0, Math.min(127, Math.round(64 + (value - 0.5) * 127)));
      sendWheelMessage([0xb0, 18, centered], force);
    }
  };
  const sendModWheel = (value: number, force = false) => {
    setModWheelValue(value);
    const now = Date.now();
    if (!force && now - wheelMidiSentAt.current < 24) return;
    wheelMidiSentAt.current = now;
    const params = currentParamsRef.current;
    switch (state.wheelAssignments.modulation) {
      case 'lfo_pitch':
        midi.sendParameter('mgPitchDepth', params.mgPitchDepth + value * (100 - params.mgPitchDepth));
        break;
      case 'lfo_filter':
        midi.sendParameter('mgFilterDepth', params.mgFilterDepth + value * (2_000 - params.mgFilterDepth));
        break;
      case 'filter_cutoff':
        midi.sendParameter('cutoff', params.cutoff + value * (12_000 - params.cutoff));
        break;
      case 'resonance':
        midi.sendParameter('resonance', params.resonance + value * (15 - params.resonance));
        break;
      case 'delay_mix':
        void midi.sendMidiMessage([0xb0, 94, Math.round(value * 127)]);
        break;
    }
  };

  useEffect(() => {
    const applyCurrentWheels = async () => {
      if (midi.isConnected && state.wheelAssignments.pitch === 'pitch_bend') {
        await sendExternalBendRange(state.bendRange);
      }
      sendPitchWheel(pitchWheelValue, true);
      sendModWheel(modWheelValue, true);
    };
    void applyCurrentWheels();
  }, [state.wheelAssignments.pitch, state.wheelAssignments.modulation, state.bendRange, midi.activeTransport, midi.isConnected]);

  const auditionVoice = (patch: (typeof patches)[number]) => {
    if (voicePreviewTimer.current) clearTimeout(voicePreviewTimer.current);
    selectPatch(patch);
    startSynthNote(72, patch.params, 0.78);
    voicePreviewTimer.current = setTimeout(() => {
      stopSynthNote(72);
      voicePreviewTimer.current = null;
    }, 1400);
  };

  React.useEffect(() => () => {
    if (voicePreviewTimer.current) {
      clearTimeout(voicePreviewTimer.current);
      stopSynthNote(72);
      voicePreviewTimer.current = null;
    }
  }, []);

  React.useEffect(() => {
    if (midi.isConnected) midi.sendPatchParameters(currentParamsRef.current);
  }, [midi.activeTransport, midi.selectedUsbOutputId, state.activePatch.id]);

  React.useEffect(() => {
    if (state.arpMode === 'OFF') {
      heldArpNotes.current = [];
      if (activeArpNote.current !== null) {
        stopSynthNote(activeArpNote.current);
        void midi.sendMidiMessage([0x80, activeArpNote.current, 0]);
      }
      activeArpNote.current = null;
      return undefined;
    }
    const rateMap: Record<string, number> = { '4n': 1, '8n': 2, '16n': 4, '32n': 8 };
    const baseInterval = 60000 / state.bpm / (rateMap[state.arpRate] ?? 4);
    let timeout: ReturnType<typeof setTimeout>;
    const tick = () => {
      const notes = heldArpNotes.current.flatMap((note) =>
        Array.from({ length: state.arpOctaves }, (_, octaveIndex) => note + octaveIndex * 12),
      ).sort((a, b) => a - b);
      if (notes.length > 0) {
        if (activeArpNote.current !== null) {
          stopSynthNote(activeArpNote.current);
          void midi.sendMidiMessage([0x80, activeArpNote.current, 0]);
        }
        let noteIndex = arpStep.current % notes.length;
        if (state.arpMode === 'DOWN') noteIndex = notes.length - 1 - noteIndex;
        if (state.arpMode === 'UP/DOWN' && notes.length > 1) {
          const reflected = arpStep.current % (2 * notes.length - 2);
          noteIndex = reflected < notes.length ? reflected : 2 * notes.length - 2 - reflected;
        }
        const noteNumber = notes[noteIndex];
        activeArpNote.current = noteNumber;
        startSynthNote(noteNumber, currentParams, 0.72);
        void midi.sendMidiMessage([0x90, noteNumber, 92]);
        arpStep.current += 1;
        const longBeat = arpStep.current % 2 === 0;
        const swingFactor = state.swing / 100;
        timeout = setTimeout(tick, baseInterval * (longBeat ? 1 + swingFactor : 1 - swingFactor));
      } else {
        timeout = setTimeout(tick, baseInterval);
      }
    };
    timeout = setTimeout(tick, 0);
    return () => {
      clearTimeout(timeout);
      if (activeArpNote.current !== null) {
        stopSynthNote(activeArpNote.current);
        void midi.sendMidiMessage([0x80, activeArpNote.current, 0]);
      }
      activeArpNote.current = null;
    };
  }, [state.arpMode, state.arpRate, state.bpm, state.swing, state.arpOctaves, state.activePatch.params, midi.sendMidiMessage]);

  const playNote = (noteNumber: number) => {
    startSynthNote(noteNumber, currentParams, 0.78);
    void midi.sendMidiMessage([0x90, noteNumber, 100]);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };
  const pressKey = (noteNumber: number) => {
    if (state.arpMode === 'OFF') {
      playNote(noteNumber);
      return;
    }
    const notes = heldArpNotes.current;
    if (state.arpLatch && notes.includes(noteNumber)) {
      heldArpNotes.current = notes.filter((note) => note !== noteNumber);
    } else if (!notes.includes(noteNumber)) {
      heldArpNotes.current = [...notes, noteNumber];
      arpStep.current = 0;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };
  const releaseKey = (noteNumber: number) => {
    if (state.arpMode === 'OFF') {
      stopSynthNote(noteNumber);
      void midi.sendMidiMessage([0x80, noteNumber, 0]);
      return;
    }
    if (state.arpLatch) return;
    heldArpNotes.current = heldArpNotes.current.filter((note) => note !== noteNumber);
    if (heldArpNotes.current.length === 0 && activeArpNote.current !== null) {
      stopSynthNote(activeArpNote.current);
      void midi.sendMidiMessage([0x80, activeArpNote.current, 0]);
      activeArpNote.current = null;
    }
  };
  const changeParam = (key: keyof typeof currentParams, value: number) => {
    update({
      activePatch: {
        ...state.activePatch,
        params: { ...currentParams, [key]: value },
      },
    });
    midi.sendParameter(key, value);
  };

  const rackPanes: RackPaneDefinition[] = [
    {
      id: 'voice-bank',
      title: 'Voice Bank',
      children: (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Synth voice menu. Current voice ${state.activePatch.bankCode} ${state.activePatch.name}. ${patches.length} presets.`}
            accessibilityHint="Shows or hides the selectable synth voices"
            accessibilityState={{ expanded: voicePickerOpen }}
            onPress={() => setVoicePickerOpen((open) => !open)}
            testID="synth-voice-selector"
            style={({ pressed }) => [
              styles.voiceSelector,
              { borderColor: colors.border, backgroundColor: colors.muted, opacity: pressed ? 0.78 : 1 },
            ]}
          >
            <View style={styles.voiceSelectorCopy}>
              <Text style={[styles.voiceSelectorLabel, { color: colors.mutedForeground }]}>SYNTH VOICE MENU</Text>
              <Text style={[styles.voiceSelectorHint, { color: colors.secondary }]}>{patches.length} voices · {state.activePatch.bankCode} {state.activePatch.name}</Text>
            </View>
            <Ionicons name={voicePickerOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.secondary} />
          </Pressable>
          {voicePickerOpen ? (
            <View style={[styles.voiceMenu, { borderColor: colors.border }]}>
              {patches.map((patch) => {
                const active = patch.id === state.activePatch.id || patch.bankCode === state.activePatch.bankCode && patch.name === state.activePatch.name;
                return (
                  <View key={patch.id} style={styles.voiceOptionRow}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Select synth voice ${patch.bankCode} ${patch.name}, ${patch.category}`}
                      accessibilityState={{ selected: active }}
                      onPress={() => selectPatch(patch)}
                      testID={`voice-option-${patch.bankCode}`}
                      style={({ pressed }) => [
                        styles.voiceSelectButton,
                        { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? `${colors.primary}24` : colors.muted, opacity: pressed ? 0.72 : 1 },
                      ]}
                    >
                      <View style={styles.voiceOptionCopy}>
                        <Text style={[styles.patchChipCode, { color: active ? colors.primary : colors.mutedForeground }]}>{patch.bankCode} · {patch.category}</Text>
                        <Text style={[styles.patchChipName, { color: colors.foreground }]} numberOfLines={1}>{patch.name}</Text>
                      </View>
                      {active ? <Ionicons name="checkmark-circle" size={19} color={colors.primary} /> : null}
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Audition synth voice ${patch.bankCode} ${patch.name}`}
                      onPress={() => auditionVoice(patch)}
                      testID={`voice-audition-${patch.bankCode}`}
                      style={({ pressed }) => [
                        styles.voiceAuditionButton,
                        { borderColor: colors.border, backgroundColor: colors.card, opacity: pressed ? 0.68 : 1 },
                      ]}
                    >
                      <Ionicons name="play" size={17} color={colors.secondary} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ) : null}
        </>
      ),
    },
    {
      id: 'performance',
      title: 'Performance Deck',
      children: (
        <>
          <SectionTitle trailing={<Tag tone="secondary">VOICE {state.activePatch.bankCode}</Tag>}>Now playing</SectionTitle>
          <View style={styles.patchHeader}>
            <View style={styles.patchIdentity}>
              <Text style={[styles.bankCode, { color: colors.secondary }]}>{state.activePatch.bankCode}</Text>
              <Text style={[styles.patchName, { color: colors.foreground }]} numberOfLines={1}>{state.activePatch.name}</Text>
            </View>
            <Ionicons name="pulse-outline" size={23} color={colors.primary} />
          </View>
          <Text style={[styles.hint, { color: colors.mutedForeground, marginTop: 10 }]}>Choose a voice in the Voice Bank menu above, then play the keyboard.</Text>
          <View style={[styles.wheelsPanel, { borderColor: colors.border, backgroundColor: colors.background }]}>
            <View style={styles.wheelPair}>
              <PerformanceWheel
                label="PITCH"
                accessibilityLabel="Pitch bend wheel"
                value={pitchWheelValue}
                accent={colors.primary}
                onChange={(value) => sendPitchWheel(value)}
                onInteractionEnd={() => sendPitchWheel(0.5, true)}
                testID="performance-pitch-wheel"
              />
              <PerformanceWheel
                label="MOD"
                accessibilityLabel="Assignable modulation wheel"
                value={modWheelValue}
                accent={colors.secondary}
                onChange={(value) => sendModWheel(value)}
                testID="performance-mod-wheel"
              />
            </View>
            <View style={styles.wheelSettings}>
              <Text style={[styles.wheelSettingsTitle, { color: colors.mutedForeground }]}>WHEEL ASSIGNMENTS</Text>
              <WheelTargetSelect
                label="PITCH"
                value={state.wheelAssignments.pitch}
                options={PITCH_WHEEL_OPTIONS}
                open={wheelMenu === 'pitch'}
                onOpen={() => setWheelMenu(wheelMenu === 'pitch' ? null : 'pitch')}
                testID="pitch-wheel-target"
              />
              {wheelMenu === 'pitch' ? (
                <WheelTargetOptions
                  options={PITCH_WHEEL_OPTIONS}
                  selected={state.wheelAssignments.pitch}
                  onSelect={(pitch) => {
                    update({ wheelAssignments: { ...state.wheelAssignments, pitch: pitch as PitchWheelTarget } });
                    setWheelMenu(null);
                  }}
                  testID="pitch-wheel-target-option"
                />
              ) : null}
              <WheelTargetSelect
                label="MOD"
                value={state.wheelAssignments.modulation}
                options={MOD_WHEEL_OPTIONS}
                open={wheelMenu === 'modulation'}
                onOpen={() => setWheelMenu(wheelMenu === 'modulation' ? null : 'modulation')}
                testID="mod-wheel-target"
              />
              {wheelMenu === 'modulation' ? (
                <WheelTargetOptions
                  options={MOD_WHEEL_OPTIONS}
                  selected={state.wheelAssignments.modulation}
                  onSelect={(modulation) => {
                    update({ wheelAssignments: { ...state.wheelAssignments, modulation: modulation as ModWheelTarget } });
                    setWheelMenu(null);
                  }}
                  testID="mod-wheel-target-option"
                />
              ) : null}
              <Text style={[styles.wheelSettingsTitle, { color: colors.mutedForeground }]}>PITCH BEND RANGE</Text>
              <View style={styles.bendRangeRow}>
                {[2, 5, 12, 24].map((range) => (
                  <ActionButton
                    key={range}
                    label={`±${range}`}
                    compact
                    secondary={state.bendRange === range}
                    onPress={() => update({ bendRange: range })}
                    testID={`bend-range-${range}`}
                  />
                ))}
              </View>
              <Text style={[styles.wheelHint, { color: colors.mutedForeground }]}>
                Pitch sends MIDI bend or its selected CC target. Mod sends its assigned CC. Both also control the live synth.
              </Text>
            </View>
          </View>
          <SectionTitle trailing={<Tag>TOUCH PERFORMANCE</Tag>}>Keyboard</SectionTitle>
          <View style={styles.octaveRow}>
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>Press and hold a key to audition</Text>
            <View style={styles.octaveButtons}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Lower keyboard octave"
                disabled={octave <= -2}
                onPress={() => setOctave((value) => Math.max(-2, value - 1))}
                style={[styles.octaveButton, { borderColor: colors.border, opacity: octave <= -2 ? 0.4 : 1 }]}
                testID="keyboard-octave-down"
              >
                <Text style={[styles.octaveText, { color: colors.foreground }]}>−</Text>
              </Pressable>
              <Text style={[styles.octaveLabel, { color: colors.secondary }]}>C{4 + octave}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Raise keyboard octave"
                disabled={octave >= 2}
                onPress={() => setOctave((value) => Math.min(2, value + 1))}
                style={[styles.octaveButton, { borderColor: colors.border, opacity: octave >= 2 ? 0.4 : 1 }]}
                testID="keyboard-octave-up"
              >
                <Text style={[styles.octaveText, { color: colors.foreground }]}>+</Text>
              </Pressable>
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.keyboard}>
              {CHROMATIC_NOTES.map((note, index) => {
                const isBlack = note.includes('♯');
                const midi = 60 + octave * 12 + index;
                return (
                  <Pressable
                    key={note}
                    accessibilityRole="button"
                    accessibilityLabel={`Play ${note}${4 + octave}`}
                    onPressIn={() => pressKey(midi)}
                    onPressOut={() => releaseKey(midi)}
                    onBlur={() => releaseKey(midi)}
                    testID={`key-${note.replace('♯', 'sharp')}`}
                    style={({ pressed }) => [
                      styles.key,
                      {
                        backgroundColor: isBlack ? colors.background : colors.foreground,
                        borderColor: colors.border,
                        transform: [{ translateY: pressed ? 3 : 0 }],
                      },
                    ]}
                  >
                    <Text style={[styles.keyLabel, { color: isBlack ? colors.secondary : colors.background }]}>{note}</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          <Text style={[styles.audioNote, { color: colors.mutedForeground }]}>Phone preview uses generated audio notes. Browser preview uses a live Web Audio oscillator.</Text>
        </>
      ),
    },
    {
      id: 'hardware-midi',
      title: 'Hardware MIDI',
      children: <HardwareMidiPanel />,
    },
    {
      id: 'synthesis',
      title: 'DW-8000 Synthesis Matrix',
      children: (
        <>
          {PARAMETER_SECTIONS.map((section) => (
            <View key={section.title} style={[styles.parameterSection, { borderTopColor: colors.border }]}>
              <Text style={[styles.parameterSectionTitle, { color: colors.secondary }]}>{section.title}</Text>
              <View style={styles.parameterGrid}>
                {section.controls.map((control) => {
                  const scale = control.scale ?? 1;
                  const value = currentParams[control.key] * scale;
                  const shownValue = Number(value.toFixed(control.decimals ?? 0));
                  const testKey = control.key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
                  return (
                    <Stepper
                      key={control.key}
                      label={control.label}
                      value={shownValue}
                      min={control.min}
                      max={control.max}
                      step={control.step}
                      suffix={control.suffix}
                      onChange={(next) => changeParam(control.key, next / scale)}
                      testID={`param-${testKey}`}
                    />
                  );
                })}
              </View>
            </View>
          ))}
          <View style={styles.noteLink}>
            <Ionicons name="save-outline" size={16} color={colors.secondary} />
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>Save this patch in the Library, then export it in a StompFlow project.</Text>
          </View>
        </>
      ),
    },
    {
      id: 'arpeggiator',
      title: 'Arpeggiator Engine',
      children: (
        <>
          <View style={styles.parameterGrid}>
            <Stepper label="Octaves" value={state.arpOctaves} min={1} max={4} step={1} onChange={(arpOctaves) => update({ arpOctaves })} testID="arp-octaves" />
            <View style={styles.arpMode}>
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>MODE</Text>
              <View style={styles.arpButtons}>
                {['OFF', 'UP', 'DOWN', 'UP/DOWN'].map((mode) => (
                  <ActionButton key={mode} label={mode} compact secondary={state.arpMode === mode} onPress={() => update({ arpMode: mode })} testID={`arp-mode-${mode}`} />
                ))}
              </View>
            </View>
          </View>
          <Text style={[styles.hint, { color: colors.mutedForeground, marginBottom: 8 }]}>RATE</Text>
          <View style={styles.arpButtons}>
            {['4n', '8n', '16n', '32n'].map((rate) => (
              <ActionButton key={rate} label={rate} compact secondary={state.arpRate === rate} onPress={() => update({ arpRate: rate })} testID={`arp-rate-${rate}`} />
            ))}
          </View>
          <ActionButton label={state.arpLatch ? 'LATCH ON' : 'LATCH OFF'} compact secondary={state.arpLatch} onPress={() => update({ arpLatch: !state.arpLatch })} testID="arp-latch" />
        </>
      ),
    },
  ];

  return (
    <StudioScreen
      eyebrow="STOMPFLOW STUDIOS / DW-8000"
      title="Synth"
      subtitle="DW-8000 voice engine · touch play"
    >
      <RackWorkspace workspaceId="synth" panes={rackPanes} />
    </StudioScreen>
  );
}

function WheelTargetSelect({
  label,
  value,
  options,
  open,
  onOpen,
  testID,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  open: boolean;
  onOpen: () => void;
  testID: string;
}) {
  const colors = useColors();
  const selected = options.find((option) => option.value === value)?.label ?? value;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} wheel target: ${selected}`}
      accessibilityState={{ expanded: open }}
      onPress={onOpen}
      testID={testID}
      style={[styles.wheelTargetButton, { borderColor: open ? colors.secondary : colors.border, backgroundColor: colors.muted }]}
    >
      <Text numberOfLines={1} style={[styles.wheelTargetLabel, { color: colors.mutedForeground }]}>{label} → {selected}</Text>
      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={13} color={colors.secondary} />
    </Pressable>
  );
}

function WheelTargetOptions({
  options,
  selected,
  onSelect,
  testID,
}: {
  options: Array<{ value: string; label: string }>;
  selected: string;
  onSelect: (value: string) => void;
  testID: string;
}) {
  const colors = useColors();
  return (
    <View style={[styles.wheelTargetMenu, { borderColor: colors.border, backgroundColor: colors.card }]}>
      {options.map((option) => (
        <Pressable
          key={option.value}
          accessibilityRole="button"
          accessibilityState={{ selected: selected === option.value }}
          onPress={() => onSelect(option.value)}
          testID={`${testID}-${option.value}`}
          style={[styles.wheelTargetOption, {
            backgroundColor: selected === option.value ? `${colors.secondary}18` : 'transparent',
            borderColor: selected === option.value ? colors.secondary : colors.border,
          }]}
        >
          <Text style={[styles.wheelTargetLabel, { color: selected === option.value ? colors.secondary : colors.foreground }]}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  patchHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 15 },
  patchIdentity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  bankCode: { fontFamily: 'Inter_700Bold', fontSize: 15, letterSpacing: 1.5 },
  patchName: { flex: 1, fontFamily: 'Inter_700Bold', fontSize: 17 },
  voiceSelector: { minHeight: 50, borderWidth: 1, borderRadius: 9, paddingHorizontal: 12, marginTop: 9, marginBottom: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  voiceSelectorCopy: { flex: 1, gap: 4 },
  voiceSelectorLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 0.8 },
  voiceSelectorHint: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  voiceMenu: { borderWidth: 1, borderRadius: 10, padding: 8, gap: 7, marginBottom: 8 },
  voiceOptionRow: { flexDirection: 'row', alignItems: 'stretch', gap: 7 },
  voiceSelectButton: { minHeight: 48, flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9 },
  voiceAuditionButton: { width: 48, minHeight: 48, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  voiceOptionCopy: { flex: 1, gap: 4 },
  patchChipCode: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1 },
  patchChipName: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  octaveRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 12 },
  hint: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, flex: 1 },
  octaveButtons: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  octaveButton: { width: 36, height: 36, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  octaveText: { fontSize: 20, fontWeight: '700' },
  octaveLabel: { fontFamily: 'Inter_700Bold', fontSize: 12, minWidth: 26, textAlign: 'center' },
  keyboard: { flexDirection: 'row', gap: 5, paddingVertical: 14, paddingHorizontal: 2 },
  key: { width: 46, height: 108, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 9 },
  keyLabel: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  audioNote: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  wheelsPanel: { borderWidth: 1, borderRadius: 10, padding: 10, marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 12 },
  wheelPair: { flexDirection: 'row', gap: 7 },
  wheelSettings: { flex: 1, minWidth: 165, gap: 6 },
  wheelSettingsTitle: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.9, marginTop: 1 },
  wheelTargetButton: { minHeight: 36, borderWidth: 1, borderRadius: 7, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  wheelTargetLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.35 },
  wheelTargetMenu: { borderWidth: 1, borderRadius: 7, padding: 4, gap: 4 },
  wheelTargetOption: { minHeight: 31, borderWidth: 1, borderRadius: 5, paddingHorizontal: 8, justifyContent: 'center' },
  bendRangeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  wheelHint: { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 13 },
  parameterSection: { marginTop: 8, borderTopWidth: 1, paddingTop: 7 },
  parameterSectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.8 },
  parameterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 10 },
  noteLink: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12 },
  arpMode: { flexBasis: '100%', marginTop: 4 },
  arpButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
});
