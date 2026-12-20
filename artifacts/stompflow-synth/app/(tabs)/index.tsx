import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { ActionButton, SectionTitle, Stepper, StudioScreen, Tag } from '@/components/StudioUI';
import { RackWorkspace, type RackPaneDefinition } from '@/components/RackWorkspace';
import { HardwareMidiPanel } from '@/components/HardwareMidiPanel';
import { PerformanceWheelControls } from '@/components/PerformanceWheelControls';
import { useMidi } from '@/contexts/MidiContext';
import { useStudio } from '@/contexts/StudioContext';
import { setSynthAudioLfoWaveform, setSynthAudioParameter, startSynthNote, stopSynthNote } from '@/lib/synth-audio';
import { ParameterSlider } from '@/components/ParameterSlider';
import { VOICE_ENGINE_MODES } from '@/constants/studio';
import { useColors } from '@/hooks/useColors';

const CHROMATIC_NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

export default function InstrumentScreen() {
  const { state, update, selectPatch, factoryPatches } = useStudio();
  const midi = useMidi();
  const colors = useColors();
  const router = useRouter();
  const [octave, setOctave] = useState(0);
  const [voicePickerOpen, setVoicePickerOpen] = useState(false);
  const voicePreviewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heldArpNotes = React.useRef<number[]>([]);
  const arpStep = React.useRef(0);
  const arpDirection = React.useRef(1);
  const activeArpNote = React.useRef<number | null>(null);
  const patches = [...factoryPatches, ...state.userPatches];
  const currentParams = state.activePatch.params;
  const currentParamsRef = useRef<Record<string, number>>({});
  currentParamsRef.current = Object.fromEntries(
    Object.entries(currentParams).filter((entry): entry is [string, number] => typeof entry[1] === 'number'),
  );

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
    setSynthAudioLfoWaveform(currentParams.mgWaveform);
  }, [currentParams.mgWaveform]);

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
    setSynthAudioParameter(key, value);
    midi.sendParameter(key, value);
  };
  const changeLfoWaveform = (waveform: typeof currentParams.mgWaveform) => {
    update({
      activePatch: {
        ...state.activePatch,
        params: { ...currentParams, mgWaveform: waveform },
      },
    });
    setSynthAudioLfoWaveform(waveform);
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
              <Text style={[styles.voiceSelectorLabel, { color: colors.mutedForeground }]}>CURRENT PATCH · {patches.length} VOICES</Text>
              <Text style={[styles.voiceSelectorHint, { color: colors.foreground }]}>{state.activePatch.bankCode} · {state.activePatch.name}</Text>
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
      id: 'voice-engine',
      title: 'Voice Architecture',
      children: (
        <>
          <Text style={[styles.hint, { color: colors.mutedForeground, marginBottom: 9 }]}>
            Select a voice module. Mono engines use one active voice; DW-8000 keeps eight-voice polyphony.
          </Text>
          <View style={styles.engineGrid}>
            {VOICE_ENGINE_MODES.map((engine) => {
              const selected = state.voiceMode === engine.id;
              const enginePatch = factoryPatches.find((patch) => patch.engineMode === engine.id);
              return (
                <Pressable
                  key={engine.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${engine.label}. ${engine.detail}`}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    if (enginePatch) selectPatch(enginePatch);
                    else if (state.voiceMode !== engine.id) selectPatch(factoryPatches[0]);
                  }}
                  testID={`voice-engine-${engine.id.toLowerCase()}`}
                  style={({ pressed }) => [
                    styles.engineOption,
                    {
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? colors.accent : colors.muted,
                      opacity: pressed ? 0.72 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.engineLabel, { color: selected ? colors.primary : colors.foreground }]}>{engine.label}</Text>
                  <Text style={[styles.engineDetail, { color: colors.mutedForeground }]}>{engine.detail}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      ),
    },
    {
      id: 'ad202-module',
      title: 'AD-202 Mono Synth',
      leading: <Ionicons name="pulse-outline" size={15} color={colors.secondary} />,
      children: (
        <>
          <View style={styles.moduleGroup}>
            <Text style={[styles.moduleHeading, { color: colors.secondary }]}>LFO · MODULATION GENERATOR</Text>
            <View style={styles.lfoWaveRow}>
              {(['sine', 'triangle', 'square', 'sawtooth'] as const).map((waveform) => {
                const selected = currentParams.mgWaveform === waveform;
                return (
                  <Pressable
                    key={waveform}
                    accessibilityRole="button"
                    accessibilityLabel={`Set LFO waveform to ${waveform}`}
                    accessibilityState={{ selected }}
                    onPress={() => changeLfoWaveform(waveform)}
                    testID={`ad202-lfo-wave-${waveform}`}
                    style={[
                      styles.waveButton,
                      {
                        borderColor: selected ? colors.primary : colors.border,
                        backgroundColor: selected ? colors.accent : colors.card,
                      },
                    ]}
                  >
                    <Text style={[styles.waveButtonText, { color: selected ? colors.primary : colors.mutedForeground }]}>
                      {waveform === 'sine' ? '∿' : waveform === 'triangle' ? '△' : waveform === 'square' ? '□' : '／'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.sliderGrid}>
              <ParameterSlider label="LFO RATE" value={currentParams.mgFreq} min={0.1} max={20} step={0.1} suffix=" Hz" onChange={(value) => changeParam('mgFreq', value)} testID="ad202-lfo-rate" />
              <ParameterSlider label="LFO DELAY" value={currentParams.mgDelay} min={0} max={2000} step={10} suffix=" ms" onChange={(value) => changeParam('mgDelay', value)} testID="ad202-lfo-delay" />
              <ParameterSlider label="PITCH DEPTH" value={currentParams.mgPitchDepth} min={0} max={100} step={1} suffix=" ct" onChange={(value) => changeParam('mgPitchDepth', value)} testID="ad202-lfo-pitch-depth" />
              <ParameterSlider label="FILTER DEPTH" value={currentParams.mgFilterDepth} min={0} max={2000} step={10} suffix=" Hz" onChange={(value) => changeParam('mgFilterDepth', value)} testID="ad202-lfo-filter-depth" />
            </View>
          </View>
          <View style={styles.moduleGroup}>
            <Text style={[styles.moduleHeading, { color: colors.secondary }]}>SOURCE MIXER · DWGS OSCILLATORS</Text>
            <View style={styles.sliderGrid}>
              <ParameterSlider label="OSC 1 DWGS WAVE" value={currentParams.osc1Wave} min={1} max={16} step={1} formatValue={(value) => `WAVE ${value}`} onChange={(value) => changeParam('osc1Wave', value)} testID="ad202-osc1-wave" />
              <ParameterSlider label="OSC 2 DWGS WAVE" value={currentParams.osc2Wave} min={1} max={16} step={1} formatValue={(value) => `WAVE ${value}`} onChange={(value) => changeParam('osc2Wave', value)} testID="ad202-osc2-wave" />
              <ParameterSlider label="OSC MIX" value={currentParams.oscMix} min={0} max={1} step={0.01} formatValue={(value) => `${Math.round(value * 100)}%`} onChange={(value) => changeParam('oscMix', value)} testID="ad202-osc-mix" />
              <ParameterSlider label="NOISE" value={currentParams.noiseLevel} min={-60} max={0} step={1} suffix=" dB" onChange={(value) => changeParam('noiseLevel', value)} testID="ad202-noise-level" />
            </View>
          </View>
          <View style={styles.moduleGroup}>
            <Text style={[styles.moduleHeading, { color: colors.secondary }]}>VCF · VCA ENVELOPES</Text>
            <View style={styles.sliderGrid}>
              <ParameterSlider label="FILTER CUTOFF" value={currentParams.cutoff} min={40} max={12000} step={10} formatValue={(value) => `${Math.round(value)} Hz`} onChange={(value) => changeParam('cutoff', value)} testID="ad202-filter-cutoff" />
              <ParameterSlider label="RESONANCE" value={currentParams.resonance} min={0} max={15} step={0.1} formatValue={(value) => value.toFixed(1)} onChange={(value) => changeParam('resonance', value)} testID="ad202-filter-resonance" />
              <ParameterSlider label="FILTER EG AMOUNT" value={currentParams.filterEnvAmount} min={0} max={5} step={0.1} formatValue={(value) => `${value.toFixed(1)} oct`} onChange={(value) => changeParam('filterEnvAmount', value)} testID="ad202-filter-env-amount" />
              <ParameterSlider label="AMP ATTACK" value={currentParams.ampAttack} min={0.005} max={3} step={0.01} formatValue={(value) => `${value.toFixed(2)} s`} onChange={(value) => changeParam('ampAttack', value)} testID="ad202-amp-attack" />
              <ParameterSlider label="AMP DECAY" value={currentParams.ampDecay} min={0.01} max={4} step={0.02} formatValue={(value) => `${value.toFixed(2)} s`} onChange={(value) => changeParam('ampDecay', value)} testID="ad202-amp-decay" />
              <ParameterSlider label="AMP SUSTAIN" value={currentParams.ampSustain} min={0} max={1} step={0.01} formatValue={(value) => `${Math.round(value * 100)}%`} onChange={(value) => changeParam('ampSustain', value)} testID="ad202-amp-sustain" />
              <ParameterSlider label="AMP RELEASE" value={currentParams.ampRelease} min={0.01} max={4} step={0.02} formatValue={(value) => `${value.toFixed(2)} s`} onChange={(value) => changeParam('ampRelease', value)} testID="ad202-amp-release" />
            </View>
          </View>
        </>
      ),
    },
    {
      id: 'performance',
      title: 'Performance Deck',
      detachable: true,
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
          <View style={styles.deckActions}>
            <SectionTitle trailing={<Tag>TOUCH PERFORMANCE</Tag>}>Keyboard</SectionTitle>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open detachable piano roll"
              onPress={() => router.push('/sequence')}
              testID="open-piano-roll"
              style={({ pressed }) => [
                styles.pianoRollButton,
                { borderColor: colors.border, backgroundColor: colors.muted, opacity: pressed ? 0.76 : 1 },
              ]}
            >
              <Ionicons name="grid-outline" size={14} color={colors.secondary} />
              <Text style={[styles.pianoRollLabel, { color: colors.foreground }]}>PIANO ROLL</Text>
            </Pressable>
          </View>
          <PerformanceWheelControls />
          <View style={styles.octaveRow}>
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>Press and hold a key to audition</Text>
            <View style={styles.octaveButtons}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Lower keyboard octave"
                disabled={octave <= -2}
                onPress={() => setOctave((value) => Math.max(-2, value - 1))}
                style={[styles.octaveButton, { borderColor: colors.border, opacity: octave <= -2 ? 0.4 : 1 }]}
              ><Text style={[styles.octaveText, { color: colors.foreground }]}>−</Text></Pressable>
              <Text style={[styles.octaveLabel, { color: colors.secondary }]}>C{4 + octave}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Raise keyboard octave"
                disabled={octave >= 2}
                onPress={() => setOctave((value) => Math.min(2, value + 1))}
                style={[styles.octaveButton, { borderColor: colors.border, opacity: octave >= 2 ? 0.4 : 1 }]}
              ><Text style={[styles.octaveText, { color: colors.foreground }]}>+</Text></Pressable>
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
          <View style={styles.parameterGrid}>
            <ParameterSlider label="CUTOFF" value={currentParams.cutoff} min={40} max={12000} step={100} formatValue={(value) => `${Math.round(value)} Hz`} onChange={(value) => changeParam('cutoff', value)} testID="param-cutoff" />
            <ParameterSlider label="RESONANCE" value={currentParams.resonance} min={0} max={15} step={0.5} formatValue={(value) => value.toFixed(1)} onChange={(value) => changeParam('resonance', value)} testID="param-resonance" />
            <ParameterSlider label="OSC BLEND" value={currentParams.oscMix} min={0} max={1} step={0.05} formatValue={(value) => `${Math.round(value * 100)}%`} onChange={(value) => changeParam('oscMix', value)} testID="param-osc-mix" />
            <ParameterSlider label="ATTACK" value={currentParams.ampAttack} min={0.005} max={3} step={0.05} formatValue={(value) => `${value.toFixed(2)} s`} onChange={(value) => changeParam('ampAttack', value)} testID="param-attack" />
            <ParameterSlider label="RELEASE" value={currentParams.ampRelease} min={0.01} max={4} step={0.05} formatValue={(value) => `${value.toFixed(2)} s`} onChange={(value) => changeParam('ampRelease', value)} testID="param-release" />
            <ParameterSlider label="OSC 1 WAVE" value={currentParams.osc1Wave} min={1} max={16} step={1} formatValue={(value) => `WAVE ${value}`} onChange={(value) => changeParam('osc1Wave', value)} testID="param-wave" />
          </View>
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
      title="Play the room."
      subtitle="DW-8000 voice engine · touch play"
    >
      <View style={[styles.midiStatusCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
        <View style={styles.midiStatusCopy}>
          <View style={[styles.midiStatusDot, { backgroundColor: midi.isConnected ? colors.primary : colors.destructive }]} />
          <View style={styles.midiStatusText}>
            <Text style={[styles.midiStatusTitle, { color: colors.foreground }]}>
              {midi.activeTransport === 'usb' ? 'USB MIDI CONNECTED' : midi.activeTransport === 'ble' ? 'BLE MIDI CONNECTED' : midi.bleStatus === 'scanning' ? 'SCANNING FOR MIDI' : 'MIDI DISCONNECTED'}
            </Text>
            <Text style={[styles.midiStatusHint, { color: colors.mutedForeground }]}>BLE / USB MIDI READY</Text>
          </View>
        </View>
        {!midi.isConnected ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Connect to a BLE MIDI device"
            accessibilityState={{ disabled: midi.bleStatus === 'scanning' || midi.bleStatus === 'connecting' }}
            disabled={midi.bleStatus === 'scanning' || midi.bleStatus === 'connecting'}
            onPress={() => { void midi.scanBle(); }}
            testID="midi-connect"
            style={({ pressed }) => [
              styles.midiConnectButton,
              { backgroundColor: colors.accent, borderColor: colors.secondary, opacity: pressed ? 0.75 : 1 },
            ]}
          >
            <Text style={[styles.midiConnectText, { color: colors.primary }]}>
              {midi.bleStatus === 'scanning' ? 'SCAN…' : midi.bleStatus === 'connecting' ? 'CONNECTING…' : 'CONNECT'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <RackWorkspace workspaceId="synth" panes={rackPanes} />
    </StudioScreen>
  );
}

const styles = StyleSheet.create({
  patchHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 15 },
  patchIdentity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  bankCode: { fontFamily: 'Inter_700Bold', fontSize: 15, letterSpacing: 1.5 },
  patchName: { flex: 1, fontFamily: 'Inter_700Bold', fontSize: 17 },
  voiceSelector: { minHeight: 54, borderWidth: 1, borderRadius: 9, paddingHorizontal: 12, marginTop: 13, marginBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  voiceSelectorCopy: { flex: 1, gap: 4 },
  voiceSelectorLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 0.8 },
  voiceSelectorHint: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  voiceMenu: { borderWidth: 1, borderRadius: 10, padding: 8, gap: 7, marginBottom: 8 },
  voiceOptionRow: { flexDirection: 'row', alignItems: 'stretch', gap: 7 },
  voiceSelectButton: { minHeight: 54, flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9 },
  voiceAuditionButton: { width: 48, minHeight: 54, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  voiceOptionCopy: { flex: 1, gap: 4 },
  patchChipCode: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1 },
  patchChipName: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  midiStatusCard: { minHeight: 58, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  midiStatusCopy: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  midiStatusDot: { width: 8, height: 8, borderRadius: 5 },
  midiStatusText: { flex: 1, minWidth: 0, gap: 3 },
  midiStatusTitle: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.5 },
  midiStatusHint: { fontFamily: 'Inter_400Regular', fontSize: 8, letterSpacing: 0.5 },
  midiConnectButton: { minHeight: 34, paddingHorizontal: 11, borderWidth: 1, borderRadius: 8, justifyContent: 'center' },
  midiConnectText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.4 },
  deckActions: { minHeight: 37, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7, marginTop: 13 },
  pianoRollButton: { minHeight: 34, paddingHorizontal: 9, borderWidth: 1, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 5 },
  pianoRollLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.5 },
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
  parameterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 10 },
  engineGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  engineOption: { minHeight: 56, flexGrow: 1, flexBasis: 145, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, justifyContent: 'center', gap: 4 },
  engineLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 0.45 },
  engineDetail: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  moduleGroup: { marginTop: 6, marginBottom: 13, gap: 8 },
  moduleHeading: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.75 },
  lfoWaveRow: { flexDirection: 'row', gap: 7 },
  waveButton: { minWidth: 42, minHeight: 38, borderWidth: 1, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  waveButtonText: { fontSize: 18, fontFamily: 'Inter_700Bold' },
  sliderGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 5 },
  noteLink: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12 },
  arpMode: { flexBasis: '100%', marginTop: 4 },
  arpButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
});
