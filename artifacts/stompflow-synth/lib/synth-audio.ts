import { DEFAULT_MIXER, type FxState, type MixerState, type SynthParams } from '@/constants/studio';
import { Platform } from 'react-native';
import { createAcid303Voice, releaseAcid303Voice, slideAcid303Voice, type Acid303Voice } from '@/lib/acid303-engine';
import { triggerDrumVoice, type DrumVoiceKind } from '@/lib/drum-engine';
import {
  createSynthVoice,
  releaseSynthVoice,
  setSynthVoicePitchBend,
  setSynthVoiceParameter,
  setSynthVoiceLfoWaveform,
  type PedalboardSettings,
  type SynthVoice,
} from '@/lib/pedalboard-graph';
import type { AudioInputDevice, AudioRuntime } from '@/lib/audio-runtime.types';
import type { AudioCaptureHandler } from '@/lib/audio-runtime.types';
import { processLoopLayerSamples } from '@/lib/loopz-project';
import type { AudioBufferSourceNodeLike, GainNodeLike } from '@/lib/pedalboard-graph';

export type AudioEngineSnapshot = {
  status: 'idle' | 'ready' | 'error';
  message: string | null;
  inputEnabled: boolean;
  monitoring: boolean;
  inputs: AudioInputDevice[];
  selectedInputId: string;
};

const emptySnapshot: AudioEngineSnapshot = {
  status: 'idle',
  message: null,
  inputEnabled: false,
  monitoring: false,
  inputs: [],
  selectedInputId: 'default',
};

let snapshot = { ...emptySnapshot };
const listeners = new Set<(state: AudioEngineSnapshot) => void>();
const noteRequests = new Map<number, number>();
const voices = new Map<number, { voice: SynthVoice; release: number }>();
let acid303Voice: Acid303Voice | null = null;
let acid303Request = 0;
const MAX_POLYPHONY = 8;
let activePolyphonyLimit = MAX_POLYPHONY;
let pitchBendRangeSemitones = 2;
let pitchBendValue = 8192;
let runtime: AudioRuntime | null = null;
let runtimePromise: Promise<AudioRuntime> | null = null;
const loopSources: Array<{ source: AudioBufferSourceNodeLike; gain: GainNodeLike }> = [];
let pedalboardSettings: PedalboardSettings = {
  busMode: 'SYNTH_ONLY',
  fx: {
    odEnabled: true,
    odDrive: 22,
    odMix: 30,
    chorusEnabled: true,
    chorusRate: 14,
    chorusMix: 45,
    reverbEnabled: true,
    reverbDecay: 24,
    reverbMix: 28,
  } as FxState,
  trimGain: 85,
  masterVolume: 80,
  mixer: DEFAULT_MIXER,
};

function publish(patch: Partial<AudioEngineSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) listener(snapshot);
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'An unknown audio error occurred.';
}

function publishError(error: unknown) {
  publish({ status: 'error', message: getErrorMessage(error) });
}

async function loadRuntime(): Promise<AudioRuntime> {
  if (runtime) return runtime;
  runtimePromise ??= (async () => {
    try {
      const module = Platform.OS === 'web'
        ? await import('@/lib/audio-runtime.web')
        : await import('@/lib/audio-runtime.native');
      const created = await module.createAudioRuntime(pedalboardSettings);
      runtime = created;
      publish({ status: 'ready', message: 'Real-time audio engine is active.' });
      return created;
    } catch (error) {
      runtimePromise = null;
      const detail = getErrorMessage(error);
      const message = Platform.OS === 'web'
        ? detail
        : `Native real-time audio could not start. Use a custom app build with the audio module; Expo Go does not include it. ${detail}`;
      const audioError = new Error(message);
      publishError(audioError);
      throw audioError;
    }
  })();
  return runtimePromise;
}

export function subscribeToAudioEngine(listener: (state: AudioEngineSnapshot) => void) {
  listeners.add(listener);
  listener(snapshot);
  return () => { listeners.delete(listener); };
}

export function getAudioEngineSnapshot(): AudioEngineSnapshot {
  return snapshot;
}

export function configurePedalboard(settings: {
  fx: FxState;
  busMode: 'SYNTH_ONLY' | 'GUITAR_LINE' | 'HYBRID_MIX';
  trimGain: number;
  masterVolume: number;
  mixer: MixerState;
}) {
  pedalboardSettings = {
    busMode: settings.busMode,
    fx: { ...settings.fx },
    trimGain: settings.trimGain,
    masterVolume: settings.masterVolume,
    mixer: { ...settings.mixer },
  };
  try {
    runtime?.configure(pedalboardSettings);
  } catch (error) {
    publishError(error);
  }
}

function applyCurrentPitchBend() {
  const semitones = ((pitchBendValue - 8192) / 8192) * pitchBendRangeSemitones;
  for (const active of voices.values()) setSynthVoicePitchBend(active.voice, semitones);
}

export function setSynthPitchBendRange(semitones: number) {
  pitchBendRangeSemitones = Math.max(1, Math.min(12, Math.round(semitones)));
  applyCurrentPitchBend();
}

export function setSynthPitchBend(value: number) {
  pitchBendValue = Math.max(0, Math.min(16383, Math.round(value)));
  applyCurrentPitchBend();
}

export function setSynthAudioParameter(key: keyof SynthParams, value: number) {
  for (const active of voices.values()) setSynthVoiceParameter(active.voice, key, value);
}

export function setSynthAudioLfoWaveform(waveform: SynthParams['mgWaveform']) {
  for (const active of voices.values()) setSynthVoiceLfoWaveform(active.voice, waveform);
}

export function setSynthVoiceMode(mode: 'DW8000_POLY' | 'AD202_MONO' | 'SUB_ACID_303' | 'TEENSY_MORPH') {
  activePolyphonyLimit = mode === 'DW8000_POLY' ? MAX_POLYPHONY : 1;
  while (voices.size > activePolyphonyLimit) {
    const oldestMidi = voices.keys().next().value;
    if (oldestMidi === undefined) break;
    stopSynthNote(oldestMidi);
  }
}

export function startSynthNote(midi: number, params: SynthParams, velocity = 0.8): boolean {
  const request = (noteRequests.get(midi) ?? 0) + 1;
  noteRequests.set(midi, request);
  const previous = voices.get(midi);
  if (previous && runtime) {
    releaseSynthVoice(runtime.context, previous.voice, previous.release);
    voices.delete(midi);
  }

  void loadRuntime()
    .then(async (audioRuntime) => {
      if (noteRequests.get(midi) !== request) return;
      if (audioRuntime.context.state !== 'running') await audioRuntime.context.resume();
      if (noteRequests.get(midi) !== request) return;
      while (voices.size >= activePolyphonyLimit && !voices.has(midi)) {
        const oldestMidi = voices.keys().next().value;
        if (oldestMidi === undefined) break;
        stopSynthNote(oldestMidi);
      }
      const voice = createSynthVoice(audioRuntime.context, audioRuntime.synthInput, midi, params, velocity);
      setSynthVoicePitchBend(voice, ((pitchBendValue - 8192) / 8192) * pitchBendRangeSemitones);
      voices.set(midi, { voice, release: params.ampRelease });
    })
    .catch(() => {
      // The engine publishes the concrete failure to the shared status panel.
    });
  return true;
}

export function playAcid303SequenceNote(midi: number, velocity: number, accent: boolean, slideIn = false) {
  const request = ++acid303Request;
  void loadRuntime()
    .then(async (audioRuntime) => {
      if (request !== acid303Request) return;
      if (audioRuntime.context.state !== 'running') await audioRuntime.context.resume();
      if (request !== acid303Request) return;
      if (slideIn && acid303Voice) {
        slideAcid303Voice(acid303Voice, midi, accent);
        return;
      }
      if (acid303Voice) releaseAcid303Voice(acid303Voice);
      acid303Voice = createAcid303Voice(audioRuntime.context, audioRuntime.acidInput, midi, velocity, accent);
    })
    .catch(() => {
      // The engine publishes the concrete failure to the shared status panel.
    });
}

export function stopAcid303SequenceVoice() {
  acid303Request += 1;
  if (!acid303Voice) return;
  releaseAcid303Voice(acid303Voice);
  acid303Voice = null;
}

export function triggerDrumSequenceHit(kind: DrumVoiceKind, velocity: number) {
  void loadRuntime()
    .then(async (audioRuntime) => {
      if (audioRuntime.context.state !== 'running') await audioRuntime.context.resume();
      const destination = kind === 'kick'
        ? audioRuntime.kickInput
        : kind === 'snare'
          ? audioRuntime.snareInput
          : audioRuntime.hatInput;
      triggerDrumVoice(audioRuntime.context, destination, kind, velocity);
    })
    .catch(() => {
      // The engine publishes the concrete failure to the shared status panel.
    });
}

export function stopSynthNote(midi: number) {
  noteRequests.set(midi, (noteRequests.get(midi) ?? 0) + 1);
  const active = voices.get(midi);
  if (!active || !runtime) return;
  voices.delete(midi);
  releaseSynthVoice(runtime.context, active.voice, active.release);
}

export function stopAllSynthNotes() {
  for (const midi of noteRequests.keys()) noteRequests.set(midi, (noteRequests.get(midi) ?? 0) + 1);
  stopAcid303SequenceVoice();
  if (!runtime) return;
  for (const [midi, active] of voices) {
    releaseSynthVoice(runtime.context, active.voice, active.release);
    voices.delete(midi);
  }
}

export async function startLiveInput() {
  try {
    const audioRuntime = await loadRuntime();
    const inputs = await audioRuntime.startInput(snapshot.selectedInputId);
    publish({
      status: 'ready',
      message: inputs.length > 0 ? 'Live input is active. Monitoring remains off until enabled.' : 'Live input is active.',
      inputEnabled: true,
      monitoring: false,
      inputs,
    });
  } catch (error) {
    publishError(error);
    throw error;
  }
}

export async function stopLiveInput() {
  if (!runtime || !snapshot.inputEnabled) return;
  try {
    await runtime.stopInput();
    publish({
      status: 'ready',
      message: 'Live input stopped.',
      inputEnabled: false,
      monitoring: false,
    });
  } catch (error) {
    publishError(error);
    throw error;
  }
}

export async function beginLoopCapture(handler: AudioCaptureHandler): Promise<boolean> {
  const wasAlreadyEnabled = snapshot.inputEnabled;
  try {
    const audioRuntime = await loadRuntime();
    audioRuntime.setCaptureHandler(handler);
    if (!wasAlreadyEnabled) await startLiveInput();
    return wasAlreadyEnabled;
  } catch (error) {
    runtime?.setCaptureHandler(null);
    throw error;
  }
}

export async function endLoopCapture(keepInputEnabled: boolean) {
  runtime?.setCaptureHandler(null);
  if (!keepInputEnabled) await stopLiveInput();
}

export type LoopPlaybackLayer = {
  samples: Float32Array;
  sampleRate: number;
  offsetPct: number;
  volumePct: number;
  muted: boolean;
  filterHz: number;
  distortionPct: number;
  fadeInPct: number;
  fadePct: number;
};

export async function startLoopPlayback(layers: LoopPlaybackLayer[], loopSeconds: number, levelPct: number) {
  stopLoopPlayback();
  if (layers.length === 0) return;
  const audioRuntime = await loadRuntime();
  if (audioRuntime.context.state !== 'running') await audioRuntime.context.resume();
  const startAt = audioRuntime.context.currentTime + 0.05;
  const level = Math.max(0, Math.min(100, levelPct)) / 100;
  for (const layer of layers) {
    if (!layer.samples.length || layer.muted || layer.volumePct <= 0) continue;
    const samples = processLoopLayerSamples(layer.samples, layer.sampleRate, layer);
    const buffer = audioRuntime.context.createBuffer(1, samples.length, layer.sampleRate);
    buffer.getChannelData(0).set(samples);
    const source = audioRuntime.context.createBufferSource();
    const gain = audioRuntime.context.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = 0;
    source.loopEnd = loopSeconds;
    gain.gain.value = level * Math.max(0, Math.min(100, layer.volumePct)) / 100;
    source.connect(gain);
    gain.connect(audioRuntime.loopInput);
    source.start(startAt + loopSeconds * (Math.max(0, Math.min(100, layer.offsetPct)) / 100));
    loopSources.push({ source, gain });
  }
}

export async function playMetronomeTick(accent = false) {
  const audioRuntime = await loadRuntime();
  if (audioRuntime.context.state !== 'running') await audioRuntime.context.resume();
  const now = audioRuntime.context.currentTime;
  const oscillator = audioRuntime.context.createOscillator();
  const envelope = audioRuntime.context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = accent ? 1320 : 880;
  envelope.gain.setValueAtTime?.(0.0001, now);
  envelope.gain.exponentialRampToValueAtTime?.(accent ? 0.18 : 0.12, now + 0.004);
  envelope.gain.exponentialRampToValueAtTime?.(0.0001, now + 0.055);
  oscillator.connect(envelope);
  envelope.connect(audioRuntime.loopInput);
  oscillator.start(now);
  oscillator.stop(now + 0.06);
  setTimeout(() => {
    try { oscillator.disconnect(); } catch { /* The tick has already ended. */ }
    try { envelope.disconnect(); } catch { /* The tick has already ended. */ }
  }, 80);
}

export function stopLoopPlayback() {
  for (const { source, gain } of loopSources.splice(0)) {
    try { source.stop(); } catch { /* The source may already have stopped. */ }
    try { source.disconnect(); } catch { /* The platform may have disconnected it. */ }
    try { gain.disconnect(); } catch { /* The platform may have disconnected it. */ }
  }
}

export async function refreshAudioInputs() {
  try {
    const audioRuntime = await loadRuntime();
    const inputs = await audioRuntime.listInputs();
    publish({ inputs });
  } catch (error) {
    publishError(error);
    throw error;
  }
}

export async function selectAudioInput(deviceId: string) {
  if (!runtime) return;
  try {
    const inputs = await runtime.selectInput(deviceId);
    runtime.setMicrophoneMonitoring(false);
    publish({ inputs, selectedInputId: deviceId, monitoring: false, message: 'Audio input selected. Monitoring is off.' });
  } catch (error) {
    publishError(error);
    throw error;
  }
}

export function setInputMonitoring(enabled: boolean) {
  if (!runtime || !snapshot.inputEnabled) return;
  runtime.setMicrophoneMonitoring(enabled);
  publish({
    monitoring: enabled,
    status: 'ready',
    message: enabled
      ? 'Input monitoring is on. Use headphones to reduce feedback.'
      : 'Input monitoring is off.',
  });
}

export function hasRealtimeAudio(): boolean {
  return Platform.OS !== 'web' || typeof globalThis.AudioContext !== 'undefined';
}
