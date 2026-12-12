import type { FxState, SynthParams } from '@/constants/studio';
import { Platform } from 'react-native';
import {
  createSynthVoice,
  releaseSynthVoice,
  type PedalboardSettings,
  type SynthVoice,
} from '@/lib/pedalboard-graph';
import type { AudioInputDevice, AudioRuntime } from '@/lib/audio-runtime.types';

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
const MAX_POLYPHONY = 8;
let runtime: AudioRuntime | null = null;
let runtimePromise: Promise<AudioRuntime> | null = null;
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
}) {
  pedalboardSettings = {
    busMode: settings.busMode,
    fx: { ...settings.fx },
    trimGain: settings.trimGain,
    masterVolume: settings.masterVolume,
  };
  try {
    runtime?.configure(pedalboardSettings);
  } catch (error) {
    publishError(error);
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
      while (voices.size >= MAX_POLYPHONY && !voices.has(midi)) {
        const oldestMidi = voices.keys().next().value;
        if (oldestMidi === undefined) break;
        stopSynthNote(oldestMidi);
      }
      const voice = createSynthVoice(audioRuntime.context, audioRuntime.synthInput, midi, params, velocity);
      voices.set(midi, { voice, release: params.ampRelease });
    })
    .catch(() => {
      // The engine publishes the concrete failure to the shared status panel.
    });
  return true;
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
