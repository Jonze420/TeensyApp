import React, { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ActionButton, SectionTitle, Stepper, StudioScreen, Tag } from '@/components/StudioUI';
import { RackWorkspace, type RackPaneDefinition } from '@/components/RackWorkspace';
import { HardwareMidiPanel } from '@/components/HardwareMidiPanel';
import { useMidi } from '@/contexts/MidiContext';
import { useStudio } from '@/contexts/StudioContext';
import { startSynthNote, stopSynthNote } from '@/lib/synth-audio';
import { useColors } from '@/hooks/useColors';

const CHROMATIC_NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

export default function InstrumentScreen() {
  const { state, update, selectPatch, factoryPatches } = useStudio();
  const midi = useMidi();
  const colors = useColors();
  const [octave, setOctave] = useState(0);
  const [voicePickerOpen, setVoicePickerOpen] = useState(false);
  const heldArpNotes = React.useRef<number[]>([]);
  const arpStep = React.useRef(0);
  const arpDirection = React.useRef(1);
  const activeArpNote = React.useRef<number | null>(null);
  const patches = [...factoryPatches, ...state.userPatches];
  const currentParams = state.activePatch.params;
  const currentParamsRef = useRef(currentParams);
  currentParamsRef.current = currentParams;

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
        startSynthNote(noteNumber, currentParams, 0.72 * (state.masterVolume / 100) * (state.trimGain / 100));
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
  }, [state.arpMode, state.arpRate, state.bpm, state.swing, state.arpOctaves, state.activePatch.params, state.masterVolume, state.trimGain, midi.sendMidiMessage]);

  const playNote = (noteNumber: number) => {
    startSynthNote(noteNumber, currentParams, 0.78 * (state.masterVolume / 100) * (state.trimGain / 100));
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
      id: 'performance',
      title: 'Performance Deck',
      children: (
        <>
          <SectionTitle trailing={<Tag tone="secondary">{patches.length} PRESETS</Tag>}>Now playing</SectionTitle>
          <View style={styles.patchHeader}>
            <View style={styles.patchIdentity}>
              <Text style={[styles.bankCode, { color: colors.secondary }]}>{state.activePatch.bankCode}</Text>
              <Text style={[styles.patchName, { color: colors.foreground }]} numberOfLines={1}>{state.activePatch.name}</Text>
            </View>
            <Ionicons name="pulse-outline" size={23} color={colors.primary} />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Select synth voice. Current voice ${state.activePatch.bankCode} ${state.activePatch.name}. ${patches.length} presets available.`}
            accessibilityHint="Opens the synth voice preset list"
            accessibilityState={{ expanded: voicePickerOpen }}
            onPress={() => setVoicePickerOpen(true)}
            testID="synth-voice-selector"
            style={({ pressed }) => [
              styles.voiceSelector,
              { borderColor: colors.border, backgroundColor: colors.muted, opacity: pressed ? 0.78 : 1 },
            ]}
          >
            <View style={styles.voiceSelectorCopy}>
              <Text style={[styles.voiceSelectorLabel, { color: colors.mutedForeground }]}>SELECT SYNTH VOICE</Text>
              <Text style={[styles.voiceSelectorHint, { color: colors.secondary }]}>{patches.length} presets available</Text>
            </View>
            <Ionicons name="chevron-down" size={20} color={colors.secondary} />
          </Pressable>
          <Modal
            visible={voicePickerOpen}
            transparent
            animationType="fade"
            onRequestClose={() => setVoicePickerOpen(false)}
          >
            <View style={styles.voiceModalRoot}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close synth voice selection"
                onPress={() => setVoicePickerOpen(false)}
                style={[StyleSheet.absoluteFill, styles.voiceModalScrim]}
              />
              <View
                accessibilityViewIsModal
                style={[styles.voiceModalCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={[styles.voiceModalHeader, { borderBottomColor: colors.border }]}>
                  <View style={styles.voiceModalHeading}>
                    <Text accessibilityRole="header" style={[styles.voiceModalTitle, { color: colors.foreground }]}>Select synth voice</Text>
                    <Text style={[styles.voiceModalSubtitle, { color: colors.mutedForeground }]}>{patches.length} presets · factory and saved voices</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close synth voice selection"
                    onPress={() => setVoicePickerOpen(false)}
                    style={[styles.voiceModalClose, { borderColor: colors.border }]}
                  >
                    <Ionicons name="close" size={19} color={colors.foreground} />
                  </Pressable>
                </View>
                <ScrollView
                  style={styles.voiceList}
                  contentContainerStyle={styles.voiceListContent}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator
                >
              {patches.map((patch) => {
                const active = patch.id === state.activePatch.id || patch.bankCode === state.activePatch.bankCode && patch.name === state.activePatch.name;
                return (
                  <Pressable
                    key={patch.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Select synth voice ${patch.bankCode} ${patch.name}, ${patch.category}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      selectPatch(patch);
                      setVoicePickerOpen(false);
                    }}
                    testID={`voice-option-${patch.bankCode}`}
                    style={({ pressed }) => [
                      styles.voiceOption,
                      { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? `${colors.primary}24` : colors.muted, opacity: pressed ? 0.72 : 1 },
                    ]}
                  >
                    <View style={styles.voiceOptionCopy}>
                      <Text style={[styles.patchChipCode, { color: active ? colors.primary : colors.mutedForeground }]}>{patch.bankCode} · {patch.category}</Text>
                      <Text style={[styles.patchChipName, { color: colors.foreground }]} numberOfLines={1}>{patch.name}</Text>
                    </View>
                    {active ? <Ionicons name="checkmark-circle" size={20} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
                </ScrollView>
              </View>
            </View>
          </Modal>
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
            <Stepper label="Cutoff" value={Math.round(currentParams.cutoff)} min={40} max={12000} step={100} suffix=" Hz" onChange={(value) => changeParam('cutoff', value)} testID="param-cutoff" />
            <Stepper label="Resonance" value={Number(currentParams.resonance.toFixed(1))} min={0} max={15} step={0.5} onChange={(value) => changeParam('resonance', value)} testID="param-resonance" />
            <Stepper label="OSC blend" value={Math.round(currentParams.oscMix * 100)} min={0} max={100} step={5} suffix="%" onChange={(value) => changeParam('oscMix', value / 100)} testID="param-osc-mix" />
            <Stepper label="Attack" value={Number(currentParams.ampAttack.toFixed(2))} min={0.005} max={3} step={0.05} suffix=" s" onChange={(value) => changeParam('ampAttack', value)} testID="param-attack" />
            <Stepper label="Release" value={Number(currentParams.ampRelease.toFixed(2))} min={0.01} max={4} step={0.05} suffix=" s" onChange={(value) => changeParam('ampRelease', value)} testID="param-release" />
            <Stepper label="OSC 1 wave" value={currentParams.osc1Wave} min={1} max={16} step={1} onChange={(value) => changeParam('osc1Wave', value)} testID="param-wave" />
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
      title="Synth"
      subtitle="Play, shape, and save a DW-8000-inspired patch for your StompFlow sessions."
    >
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
  voiceModalRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  voiceModalScrim: { backgroundColor: 'rgba(0, 0, 0, 0.72)' },
  voiceModalCard: { width: '100%', maxWidth: 520, maxHeight: '82%', borderWidth: 1, borderRadius: 14, padding: 16 },
  voiceModalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: 13, borderBottomWidth: 1 },
  voiceModalHeading: { flex: 1, gap: 4 },
  voiceModalTitle: { fontFamily: 'Inter_700Bold', fontSize: 18 },
  voiceModalSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
  voiceModalClose: { width: 44, height: 44, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  voiceList: { flexGrow: 0, marginTop: 12 },
  voiceListContent: { gap: 8, paddingBottom: 2 },
  voiceOption: { minHeight: 56, borderWidth: 1, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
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
  parameterGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 10 },
  noteLink: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12 },
  arpMode: { flexBasis: '100%', marginTop: 4 },
  arpButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
});
