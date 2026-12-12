import type { SynthParams } from '@/constants/studio';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';

type AudioRoot = typeof globalThis & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

type Voice = { oscillators: OscillatorNode[]; envelope: GainNode };

let context: AudioContext | null = null;
const voices = new Map<number, Voice>();
const nativeVoices = new Map<number, { player: AudioPlayer; file: File }>();
const noteRequests = new Map<number, number>();
let audioModeReady: Promise<void> | null = null;

export function hasRealtimeAudio(): boolean {
  const root = globalThis as AudioRoot;
  return Boolean(root.AudioContext || root.webkitAudioContext);
}

function getContext(): AudioContext | null {
  if (context) return context;
  const root = globalThis as AudioRoot;
  const Constructor = root.AudioContext ?? root.webkitAudioContext;
  if (!Constructor) return null;
  context = new Constructor();
  return context;
}

function oscillatorType(wave: number): OscillatorType {
  if (wave === 16 || wave === 3 || wave === 15) return 'sine';
  if (wave === 2 || wave === 7 || wave === 8) return 'square';
  if (wave === 4 || wave === 5 || wave === 6 || wave === 9 || wave === 10) return 'triangle';
  return 'sawtooth';
}

export function startBrowserNote(midi: number, params: SynthParams, velocity = 0.8) {
  const audio = getContext();
  if (!audio) return false;
  void audio.resume();
  stopBrowserNote(midi);

  const now = audio.currentTime;
  const envelope = audio.createGain();
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = Math.max(80, Math.min(16000, params.cutoff));
  filter.Q.value = Math.max(0.1, params.resonance);
  envelope.gain.setValueAtTime(0.0001, now);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.03, velocity), now + Math.max(0.005, params.ampAttack));
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.02, velocity * params.ampSustain), now + Math.max(0.06, params.ampAttack + params.ampDecay));
  filter.connect(envelope);
  envelope.connect(audio.destination);

  const fundamental = 440 * Math.pow(2, (midi - 69) / 12);
  const secondFrequency = fundamental * Math.pow(2, params.osc2Interval / 12) * Math.pow(2, params.osc2Detune / 1200);
  const oscillators = [params.osc1Wave, params.osc2Wave].map((wave, index) => {
    const oscillator = audio.createOscillator();
    oscillator.type = oscillatorType(wave);
    oscillator.frequency.value = index === 0 ? fundamental : secondFrequency;
    const mix = audio.createGain();
    mix.gain.value = index === 0 ? Math.sqrt(1 - params.oscMix) : Math.sqrt(params.oscMix);
    oscillator.connect(mix);
    mix.connect(filter);
    oscillator.start();
    return oscillator;
  });
  voices.set(midi, { oscillators, envelope });
  return true;
}

export function stopBrowserNote(midi: number) {
  const audio = getContext();
  const voice = voices.get(midi);
  if (!audio || !voice) return;
  voices.delete(midi);
  const now = audio.currentTime;
  voice.envelope.gain.cancelScheduledValues(now);
  voice.envelope.gain.setTargetAtTime(0.0001, now, Math.max(0.025, Math.min(0.2, voice.envelope.gain.value || 0.05)));
  for (const oscillator of voice.oscillators) {
    try { oscillator.stop(now + 0.5); } catch { /* Already stopped. */ }
  }
}

function renderWave(wave: number, phase: number) {
  if (wave === 16 || wave === 3 || wave === 15) return Math.sin(phase);
  if (wave === 2 || wave === 7 || wave === 8) return Math.sin(phase) >= 0 ? 1 : -1;
  if (wave === 4 || wave === 5 || wave === 6 || wave === 9 || wave === 10) return (2 / Math.PI) * Math.asin(Math.sin(phase));
  return 2 * (phase / (2 * Math.PI) - Math.floor(phase / (2 * Math.PI) + 0.5));
}

function makeWav(midi: number, params: SynthParams, velocity: number) {
  const sampleRate = 22050;
  const duration = 1.8;
  const frames = Math.floor(sampleRate * duration);
  const bytes = new Uint8Array(44 + frames * 2);
  const view = new DataView(bytes.buffer);
  const writeText = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) bytes[offset + index] = value.charCodeAt(index);
  };
  writeText(0, 'RIFF');
  view.setUint32(4, 36 + frames * 2, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, 'data');
  view.setUint32(40, frames * 2, true);

  const baseFrequency = 440 * Math.pow(2, (midi - 69) / 12);
  const secondFrequency = baseFrequency * Math.pow(2, params.osc2Interval / 12) * Math.pow(2, params.osc2Detune / 1200);
  const attack = Math.max(0.005, params.ampAttack);
  const decay = Math.max(0.01, params.ampDecay);
  const sustain = Math.max(0.08, Math.min(1, params.ampSustain));
  const releaseStart = 1.35;
  const cutoff = Math.max(90, Math.min(9000, params.cutoff));
  const filterCoefficient = 1 - Math.exp((-2 * Math.PI * cutoff) / sampleRate);
  let phaseA = 0;
  let phaseB = 0;
  let filtered = 0;
  for (let frame = 0; frame < frames; frame += 1) {
    const time = frame / sampleRate;
    const envelope = time < attack
      ? time / attack
      : time < attack + decay
        ? 1 - ((1 - sustain) * (time - attack)) / decay
        : time < releaseStart
          ? sustain
          : sustain * Math.max(0, 1 - (time - releaseStart) / (duration - releaseStart));
    const oscMix = Math.max(0, Math.min(1, params.oscMix));
    const oscSample = renderWave(params.osc1Wave, phaseA) * Math.sqrt(1 - oscMix) +
      renderWave(params.osc2Wave, phaseB) * Math.sqrt(oscMix);
    filtered += filterCoefficient * (oscSample - filtered);
    const sample = filtered * envelope * Math.max(0, Math.min(1, velocity)) * 0.42;
    view.setInt16(44 + frame * 2, Math.round(Math.max(-1, Math.min(1, sample)) * 32767), true);
    phaseA += (2 * Math.PI * baseFrequency) / sampleRate;
    phaseB += (2 * Math.PI * secondFrequency) / sampleRate;
  }
  return bytes;
}

async function startNativeNote(midi: number, params: SynthParams, velocity: number) {
  const token = (noteRequests.get(midi) ?? 0) + 1;
  noteRequests.set(midi, token);
  const file = new File(Paths.cache, `stompflow-note-${midi}-${token}.wav`);
  try {
    audioModeReady ??= setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' });
    await audioModeReady;
    file.create({ overwrite: true });
    await file.write(makeWav(midi, params, velocity));
    if (noteRequests.get(midi) !== token) {
      file.delete();
      return;
    }
    const player = createAudioPlayer(file.uri, { updateInterval: 1000 });
    player.volume = 0.82;
    const previous = nativeVoices.get(midi);
    previous?.player.remove();
    if (previous?.file.exists) previous.file.delete();
    while (nativeVoices.size >= 8) {
      const oldestMidi = nativeVoices.keys().next().value;
      if (oldestMidi === undefined) break;
      const oldest = nativeVoices.get(oldestMidi);
      nativeVoices.delete(oldestMidi);
      oldest?.player.remove();
      if (oldest?.file.exists) oldest.file.delete();
    }
    nativeVoices.set(midi, { player, file });
    player.play();
    setTimeout(() => {
      const active = nativeVoices.get(midi);
      if (active?.player === player) {
        nativeVoices.delete(midi);
        player.remove();
        if (file.exists) file.delete();
      }
    }, 1900);
  } catch (error) {
    if (file.exists) file.delete();
    throw error;
  }
}

export function startSynthNote(midi: number, params: SynthParams, velocity = 0.8) {
  if (hasRealtimeAudio() && getContext()) return startBrowserNote(midi, params, velocity);
  void startNativeNote(midi, params, velocity).catch(() => undefined);
  return true;
}

export function stopSynthNote(midi: number) {
  stopBrowserNote(midi);
  noteRequests.set(midi, (noteRequests.get(midi) ?? 0) + 1);
  const active = nativeVoices.get(midi);
  if (!active) return;
  nativeVoices.delete(midi);
  active.player.volume = 0;
  setTimeout(() => {
    active.player.remove();
    if (active.file.exists) active.file.delete();
  }, 60);
}
