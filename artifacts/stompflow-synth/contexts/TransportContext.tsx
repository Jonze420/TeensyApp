import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useStudio } from '@/contexts/StudioContext';
import { useMidi } from '@/contexts/MidiContext';
import {
  playAcid303SequenceNote,
  startSynthNote,
  stopAcid303SequenceVoice,
  stopAllSynthNotes,
  stopSynthNote,
  triggerDrumSequenceHit,
} from '@/lib/synth-audio';
import { noteToMidi } from '@/lib/midi-notes';

type ClockSource = 'local' | 'external';

type TransportContextValue = {
  playing: boolean;
  playhead: number;
  externalClockActive: boolean;
  play: () => void;
  stop: () => void;
  toggle: () => void;
  reset: () => void;
};

const TransportContext = createContext<TransportContextValue | null>(null);

export function TransportProvider({ children }: { children: React.ReactNode }) {
  const { state, update } = useStudio();
  const midi = useMidi();
  const [playing, setPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(-1);
  const [externalClockActive, setExternalClockActive] = useState(false);
  const [clockSource, setClockSource] = useState<ClockSource>('local');
  const stepRef = useRef(0);
  const playingRef = useRef(false);
  const sourceRef = useRef<ClockSource>('local');
  const clockPulseCountRef = useRef(0);
  const quarterStartRef = useRef<number | null>(null);
  const externalClockTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noteOffTimersRef = useRef(new Set<ReturnType<typeof setTimeout>>());
  const activeNotesRef = useRef(new Set<number>());
  const acidSlideRef = useRef(false);
  const acidVoiceGenerationRef = useRef(0);
  const playbackRef = useRef({
    tracks: state.tracks,
    params: state.activePatch.params,
    bpm: state.bpm,
    swing: state.swing,
  });
  playbackRef.current = {
    tracks: state.tracks,
    params: state.activePatch.params,
    bpm: state.bpm,
    swing: state.swing,
  };

  const setSource = useCallback((source: ClockSource) => {
    sourceRef.current = source;
    setClockSource(source);
  }, []);

  const stopActiveNotes = useCallback(() => {
    for (const timer of noteOffTimersRef.current) clearTimeout(timer);
    noteOffTimersRef.current.clear();
    for (const note of activeNotesRef.current) void midi.sendMidiMessage([0x80, note, 0]);
    activeNotesRef.current.clear();
    acidSlideRef.current = false;
    acidVoiceGenerationRef.current += 1;
    stopAllSynthNotes();
  }, [midi.sendMidiMessage]);

  const playStep = useCallback((currentStep: number) => {
    const current = playbackRef.current;
    setPlayhead(currentStep);
    current.tracks.forEach((track) => {
      const trackStep = track.steps[currentStep % track.length];
      if (track.kind === 'acid') {
        if (!trackStep?.on || track.muted) {
          acidSlideRef.current = false;
          acidVoiceGenerationRef.current += 1;
          stopAcid303SequenceVoice();
          return;
        }
        const note = noteToMidi(trackStep.note);
        const velocity = Math.max(1, Math.min(127, Math.round(trackStep.velocity * (trackStep.accent ? 1.28 : 1))));
        playAcid303SequenceNote(note, velocity / 127, trackStep.accent, acidSlideRef.current);
        const generation = ++acidVoiceGenerationRef.current;
        acidSlideRef.current = trackStep.slide;
        if (!trackStep.slide) {
          const releaseTimer = setTimeout(() => {
            noteOffTimersRef.current.delete(releaseTimer);
            if (acidVoiceGenerationRef.current === generation) {
              acidSlideRef.current = false;
              stopAcid303SequenceVoice();
            }
          }, Math.max(45, Math.round((60000 / current.bpm / 4) * 0.88)));
          noteOffTimersRef.current.add(releaseTimer);
        }
        activeNotesRef.current.add(note);
        void midi.sendMidiMessage([0x90, note, velocity]);
        const midiTimer = setTimeout(() => {
          noteOffTimersRef.current.delete(midiTimer);
          activeNotesRef.current.delete(note);
          void midi.sendMidiMessage([0x80, note, 0]);
        }, Math.max(45, Math.round((60000 / current.bpm / 4) * 0.88)));
        noteOffTimersRef.current.add(midiTimer);
        return;
      }
      if (trackStep?.on && !track.muted) {
        const note = noteToMidi(trackStep.note);
        const velocity = Math.max(1, Math.min(127, Math.round(trackStep.velocity)));
        if (track.kind === 'kick') {
          triggerDrumSequenceHit(note >= 26 ? 'snare' : 'kick', velocity / 127);
        } else if (track.kind === 'hat') {
          triggerDrumSequenceHit(note >= 82 ? 'openHat' : 'closedHat', velocity / 127);
        } else {
          startSynthNote(note, current.params, velocity / 127);
        }
        activeNotesRef.current.add(note);
        void midi.sendMidiMessage([0x90, note, velocity]);
        const timer = setTimeout(() => {
          noteOffTimersRef.current.delete(timer);
          activeNotesRef.current.delete(note);
          stopSynthNote(note);
          void midi.sendMidiMessage([0x80, note, 0]);
        }, 150);
        noteOffTimersRef.current.add(timer);
      }
    });
    stepRef.current = (currentStep + 1) % 16;
  }, [midi.sendMidiMessage]);

  const stop = useCallback((sendMidi = true) => {
    const wasLocal = sourceRef.current === 'local' && playingRef.current;
    playingRef.current = false;
    setPlaying(false);
    setExternalClockActive(false);
    if (externalClockTimeoutRef.current) clearTimeout(externalClockTimeoutRef.current);
    externalClockTimeoutRef.current = null;
    stopActiveNotes();
    midi.stopMidiClock(sendMidi && wasLocal);
    setPlayhead(-1);
    stepRef.current = 0;
  }, [midi.stopMidiClock, stopActiveNotes]);

  const play = useCallback(() => {
    if (playingRef.current && sourceRef.current === 'local') return;
    stopActiveNotes();
    setSource('local');
    setExternalClockActive(false);
    playingRef.current = true;
    setPlaying(true);
    setPlayhead(-1);
    stepRef.current = 0;
    midi.startMidiClock();
  }, [midi.startMidiClock, setSource, stopActiveNotes]);

  const toggle = useCallback(() => {
    if (playingRef.current) stop();
    else play();
  }, [play, stop]);
  const reset = useCallback(() => {
    stepRef.current = 0;
    setPlayhead(-1);
  }, []);

  useEffect(() => {
    if (!playing || clockSource !== 'local') return;
    const interval = 60000 / state.bpm / 4;
    let timeout: ReturnType<typeof setTimeout>;
    const tick = () => {
      const currentStep = stepRef.current;
      playStep(currentStep);
      const swingFactor = state.swing / 100;
      timeout = setTimeout(tick, interval * (currentStep % 2 === 0 ? 1 + swingFactor : 1 - swingFactor));
    };
    timeout = setTimeout(tick, 0);
    return () => clearTimeout(timeout);
  }, [playing, clockSource, state.bpm, state.swing, playStep]);

  useEffect(() => midi.subscribeToMessages((message) => {
    const status = message[0];
    if (status === 0xfa) {
      if (sourceRef.current === 'local' && playingRef.current) return;
      setSource('external');
      midi.stopMidiClock(false);
      stopActiveNotes();
      stepRef.current = 0;
      setPlayhead(-1);
      playingRef.current = true;
      setPlaying(true);
      setExternalClockActive(true);
      clockPulseCountRef.current = 0;
      quarterStartRef.current = null;
      return;
    }
    if (status === 0xfc) {
      setSource('external');
      setExternalClockActive(false);
      clockPulseCountRef.current = 0;
      quarterStartRef.current = null;
      if (externalClockTimeoutRef.current) clearTimeout(externalClockTimeoutRef.current);
      externalClockTimeoutRef.current = null;
      stop(false);
      setSource('external');
      return;
    }
    if (status !== 0xf8 || sourceRef.current !== 'external') return;

    const now = Date.now();
    clockPulseCountRef.current += 1;
    if (clockPulseCountRef.current === 1) {
      quarterStartRef.current = now;
    } else if ((clockPulseCountRef.current - 1) % 24 === 0 && quarterStartRef.current !== null) {
      const elapsed = now - quarterStartRef.current;
      const bpm = Math.round(60000 / elapsed);
      if (bpm >= 40 && bpm <= 240) {
        // Keep the display tempo aligned with the incoming hardware clock.
        update({ bpm });
      }
      quarterStartRef.current = now;
    }
    setExternalClockActive(true);
    if (playingRef.current && clockPulseCountRef.current % 6 === 0) playStep(stepRef.current);
    if (externalClockTimeoutRef.current) clearTimeout(externalClockTimeoutRef.current);
    externalClockTimeoutRef.current = setTimeout(() => setExternalClockActive(false), 500);
  }), [midi.subscribeToMessages, midi.stopMidiClock, playStep, setSource, stop, stopActiveNotes, update]);

  useEffect(() => () => {
    if (externalClockTimeoutRef.current) clearTimeout(externalClockTimeoutRef.current);
    stopActiveNotes();
    midi.stopMidiClock(sourceRef.current === 'local' && playingRef.current);
  }, [midi.stopMidiClock, stopActiveNotes]);

  const value = useMemo(() => ({
    playing,
    playhead,
    externalClockActive,
    play,
    stop: () => stop(),
    toggle,
    reset,
  }), [playing, playhead, externalClockActive, play, stop, toggle, reset]);

  return <TransportContext.Provider value={value}>{children}</TransportContext.Provider>;
}

export function useTransport() {
  const context = useContext(TransportContext);
  if (!context) throw new Error('useTransport must be used inside TransportProvider.');
  return context;
}
