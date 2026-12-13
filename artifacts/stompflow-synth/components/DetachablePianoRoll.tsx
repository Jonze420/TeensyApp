import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ActionButton } from '@/components/StudioUI';
import { useStudio } from '@/contexts/StudioContext';
import { useColors } from '@/hooks/useColors';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function noteToMidi(note: string): number {
  const match = /^([A-G])(#?)(-?\d+)$/.exec(note);
  if (!match) return 60;
  const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  return (Number(match[3]) + 1) * 12 + semitones[match[1]] + (match[2] ? 1 : 0);
}

function midiToNote(midi: number): string {
  return `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

function PianoRollGrid({
  trackIndex,
  setTrackIndex,
  octave,
  setOctave,
  playing,
  playhead,
}: {
  trackIndex: number;
  setTrackIndex: (index: number) => void;
  octave: number;
  setOctave: (octave: number) => void;
  playing: boolean;
  playhead: number;
}) {
  const { state, update } = useStudio();
  const colors = useColors();
  const track = state.tracks[trackIndex] ?? state.tracks[0];
  if (!track) return null;
  const firstMidi = (octave + 1) * 12;
  const notes = Array.from({ length: 12 }, (_, index) => firstMidi + 11 - index);

  const setNote = (stepIndex: number, midi: number) => {
    update({
      tracks: state.tracks.map((currentTrack, index) => index !== trackIndex ? currentTrack : ({
        ...currentTrack,
        steps: currentTrack.steps.map((step, currentStep) => {
          if (currentStep !== stepIndex) return step;
          const sameNote = step.on && noteToMidi(step.note) === midi;
          return { ...step, on: !sameNote, note: midiToNote(midi) };
        }),
      })),
    });
  };

  return (
    <View>
      <View style={styles.editorToolbar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackPicker}>
          {state.tracks.map((item, index) => {
            const selected = index === trackIndex;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`Edit piano roll for ${item.name}`}
                accessibilityState={{ selected }}
                onPress={() => setTrackIndex(index)}
                testID={`piano-roll-track-${index + 1}`}
                style={[styles.trackChip, { borderColor: selected ? colors.secondary : colors.border, backgroundColor: selected ? `${colors.secondary}20` : colors.background }]}
              >
                <Text style={[styles.trackChipText, { color: selected ? colors.secondary : colors.mutedForeground }]}>{index + 1} · {item.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={styles.octaveControls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lower piano roll octave"
            disabled={octave <= 1}
            onPress={() => setOctave(Math.max(1, octave - 1))}
            style={[styles.octaveButton, { borderColor: colors.border, opacity: octave <= 1 ? 0.4 : 1 }]}
          ><Ionicons name="remove" size={15} color={colors.foreground} /></Pressable>
          <Text style={[styles.octaveLabel, { color: colors.secondary }]}>C{octave}–B{octave}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Raise piano roll octave"
            disabled={octave >= 7}
            onPress={() => setOctave(Math.min(7, octave + 1))}
            style={[styles.octaveButton, { borderColor: colors.border, opacity: octave >= 7 ? 0.4 : 1 }]}
          ><Ionicons name="add" size={15} color={colors.foreground} /></Pressable>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.pianoGridScroll}>
        <View>
          <View style={styles.gridRow}>
            <Text style={[styles.noteLabel, { color: colors.mutedForeground }]}>NOTE</Text>
            {Array.from({ length: track.length }, (_, index) => (
              <Text key={index} style={[styles.stepHeader, { color: colors.mutedForeground }]}>{String(index + 1).padStart(2, '0')}</Text>
            ))}
          </View>
          <ScrollView style={styles.noteRows} nestedScrollEnabled showsVerticalScrollIndicator>
            {notes.map((midi) => (
              <View key={midi} style={styles.gridRow}>
                <Text style={[styles.noteLabel, { color: midi % 12 === 0 ? colors.secondary : colors.mutedForeground }]}>{midiToNote(midi)}</Text>
                {track.steps.slice(0, track.length).map((step, stepIndex) => {
                  const active = step.on && noteToMidi(step.note) === midi;
                  const current = playing && playhead % track.length === stepIndex;
                  return (
                    <Pressable
                      key={stepIndex}
                      accessibilityRole="button"
                      accessibilityLabel={`${track.name}, step ${stepIndex + 1}, ${midiToNote(midi)}, ${active ? 'active' : 'empty'}`}
                      accessibilityState={{ selected: active }}
                      onPress={() => setNote(stepIndex, midi)}
                      testID={`piano-roll-step-${stepIndex + 1}-note-${midi}`}
                      style={({ pressed }) => [
                        styles.noteCell,
                        {
                          backgroundColor: active ? colors.primary : current ? `${colors.secondary}28` : colors.background,
                          borderColor: active ? colors.primary : current ? colors.secondary : colors.border,
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
      <Text style={[styles.hint, { color: colors.mutedForeground }]}>Tap a cell to set its pitch and gate. Tap the same cell again to clear it.</Text>
    </View>
  );
}

export function DetachablePianoRoll({
  detached,
  onDetachedChange,
  playing,
  playhead,
}: {
  detached: boolean;
  onDetachedChange: (detached: boolean) => void;
  playing: boolean;
  playhead: number;
}) {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const [trackIndex, setTrackIndex] = useState(0);
  const [octave, setOctave] = useState(4);
  const drag = useRef(new Animated.ValueXY()).current;
  const position = useRef({ x: 0, y: 0 });
  const modalWidth = Math.min(540, Math.max(280, width - 72));
  const modalHeight = Math.min(700, Math.max(360, height - 48));
  const maxX = Math.max(0, Math.min(180, (width - modalWidth) / 2 - 10));
  const maxY = Math.max(0, Math.min(220, (height - modalHeight) / 2 - 10));
  const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

  useEffect(() => {
    if (!detached) return;
    position.current = { x: 0, y: 0 };
    drag.setValue({ x: 0, y: 0 });
  }, [detached, drag]);

  useEffect(() => {
    if (!detached) return;
    const x = Math.max(-maxX, Math.min(maxX, position.current.x));
    const y = Math.max(-maxY, Math.min(maxY, position.current.y));
    position.current = { x, y };
    drag.setValue({ x, y });
  }, [detached, drag, maxX, maxY]);

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 4 || Math.abs(gesture.dy) > 4,
    onPanResponderGrant: () => {
      drag.setOffset(position.current);
      drag.setValue({ x: 0, y: 0 });
    },
    onPanResponderMove: (_, gesture) => {
      drag.setValue({
        x: Math.max(-maxX - position.current.x, Math.min(maxX - position.current.x, gesture.dx)),
        y: Math.max(-maxY - position.current.y, Math.min(maxY - position.current.y, gesture.dy)),
      });
    },
    onPanResponderRelease: (_, gesture) => {
      position.current = { x: clamp(position.current.x + gesture.dx, maxX), y: clamp(position.current.y + gesture.dy, maxY) };
      drag.flattenOffset();
    },
    onPanResponderTerminate: (_, gesture) => {
      position.current = { x: clamp(position.current.x + gesture.dx, maxX), y: clamp(position.current.y + gesture.dy, maxY) };
      drag.flattenOffset();
    },
  }), [drag, maxX, maxY]);

  const nudge = (x: number, y: number) => {
    position.current = { x: clamp(position.current.x + x, maxX), y: clamp(position.current.y + y, maxY) };
    drag.setValue(position.current);
  };

  return (
    <>
      {detached ? (
        <View style={[styles.detachedNotice, { borderColor: colors.secondary, backgroundColor: `${colors.secondary}12` }]}>
          <Ionicons name="open-outline" size={17} color={colors.secondary} />
          <Text style={[styles.detachedNoticeText, { color: colors.foreground }]}>Floating piano roll is open.</Text>
        </View>
      ) : (
        <PianoRollGrid
          trackIndex={trackIndex}
          setTrackIndex={setTrackIndex}
          octave={octave}
          setOctave={setOctave}
          playing={playing}
          playhead={playhead}
        />
      )}
      <Modal
        visible={detached}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => onDetachedChange(false)}
      >
        <View style={styles.scrim} accessibilityViewIsModal>
          <Animated.View
            style={[
              styles.floatingPanel,
              {
                width: modalWidth,
                maxHeight: modalHeight,
                backgroundColor: colors.card,
                borderColor: colors.secondary,
                transform: drag.getTranslateTransform(),
              },
            ]}
          >
            <View {...panResponder.panHandlers} style={[styles.floatingHeader, { borderBottomColor: colors.border }]}>
              <View style={styles.floatingTitle}>
                <Ionicons name="move" size={17} color={colors.secondary} />
                <View>
                  <Text accessibilityRole="header" style={[styles.floatingTitleText, { color: colors.foreground }]}>DETACHED PIANO ROLL</Text>
                  <Text style={[styles.dragHint, { color: colors.mutedForeground }]}>Drag this bar or use arrows to move</Text>
                </View>
              </View>
              <View style={styles.floatingControls}>
                <Pressable accessibilityRole="button" accessibilityLabel="Move piano roll up" onPress={() => nudge(0, -36)} style={styles.moveButton}>
                  <Ionicons name="chevron-up" size={16} color={colors.secondary} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Move piano roll down" onPress={() => nudge(0, 36)} style={styles.moveButton}>
                  <Ionicons name="chevron-down" size={16} color={colors.secondary} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Move piano roll left" onPress={() => nudge(-36, 0)} style={styles.moveButton}>
                  <Ionicons name="chevron-back" size={16} color={colors.secondary} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Move piano roll right" onPress={() => nudge(36, 0)} style={styles.moveButton}>
                  <Ionicons name="chevron-forward" size={16} color={colors.secondary} />
                </Pressable>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Reattach piano roll"
                onPress={() => onDetachedChange(false)}
                style={[styles.reattachButton, { borderColor: colors.secondary }]}
              >
                <Text style={[styles.reattachText, { color: colors.secondary }]}>ATTACH</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close floating piano roll"
                onPress={() => onDetachedChange(false)}
                style={styles.moveButton}
              >
                <Ionicons name="close" size={18} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <ScrollView style={styles.floatingBody} contentContainerStyle={styles.floatingBodyContent} keyboardShouldPersistTaps="handled">
              <PianoRollGrid
                trackIndex={trackIndex}
                setTrackIndex={setTrackIndex}
                octave={octave}
                setOctave={setOctave}
                playing={playing}
                playhead={playhead}
              />
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

export function openPianoRollLabel(detached: boolean) {
  return detached ? 'RETURN TO ROLL' : 'DETACH ROLL';
}

export function PianoRollDetachAction({ onPress, detached }: { onPress: () => void; detached: boolean }) {
  return <ActionButton label={openPianoRollLabel(detached)} compact secondary onPress={onPress} testID="piano-roll-detach" />;
}

const styles = StyleSheet.create({
  editorToolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 9 },
  trackPicker: { flexDirection: 'row', gap: 6, paddingRight: 4 },
  trackChip: { minHeight: 34, borderWidth: 1, borderRadius: 7, paddingHorizontal: 9, justifyContent: 'center' },
  trackChipText: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.3 },
  octaveControls: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  octaveButton: { width: 30, height: 30, borderWidth: 1, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  octaveLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, minWidth: 44, textAlign: 'center' },
  pianoGridScroll: { paddingBottom: 5 },
  noteRows: { maxHeight: 290 },
  gridRow: { height: 27, flexDirection: 'row', alignItems: 'center', gap: 4 },
  noteLabel: { width: 39, fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.2 },
  stepHeader: { width: 25, textAlign: 'center', fontFamily: 'Inter_600SemiBold', fontSize: 8 },
  noteCell: { width: 25, height: 22, borderWidth: 1, borderRadius: 4 },
  hint: { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 15, marginTop: 6 },
  detachedNotice: { minHeight: 48, borderWidth: 1, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  detachedNoticeText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 12 },
  scrim: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 12, backgroundColor: 'rgba(4, 6, 10, 0.78)' },
  floatingPanel: { borderWidth: 1, borderRadius: 14, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.4, shadowRadius: 22, elevation: 18 },
  floatingHeader: { minHeight: 56, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7, paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 1 },
  floatingTitle: { minWidth: 130, flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7 },
  floatingTitleText: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 0.8 },
  dragHint: { fontFamily: 'Inter_400Regular', fontSize: 9, marginTop: 2 },
  floatingControls: { flexDirection: 'row', gap: 3 },
  moveButton: { width: 25, height: 28, alignItems: 'center', justifyContent: 'center' },
  reattachButton: { minHeight: 30, borderWidth: 1, borderRadius: 6, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center' },
  reattachText: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.6 },
  floatingBody: { flexGrow: 0 },
  floatingBodyContent: { padding: 12 },
});
