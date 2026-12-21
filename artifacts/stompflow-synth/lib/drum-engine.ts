import type {
  AudioBufferLike,
  AudioContextLike,
  AudioNodeLike,
  GainNodeLike,
  OscillatorNodeLike,
} from '@/lib/pedalboard-graph';

export type DrumVoiceKind = 'kick' | 'snare' | 'closedHat' | 'openHat';

const noiseBuffers = new WeakMap<AudioContextLike, AudioBufferLike>();

export function triggerDrumVoice(
  context: AudioContextLike,
  destination: AudioNodeLike,
  kind: DrumVoiceKind,
  velocity: number,
): void {
  const safeVelocity = Math.min(1, Math.max(0.02, velocity));
  const now = context.currentTime;
  if (kind === 'kick') {
    triggerKick(context, destination, safeVelocity, now);
    return;
  }
  if (kind === 'snare') {
    triggerSnare(context, destination, safeVelocity, now);
    return;
  }
  triggerHat(context, destination, safeVelocity, now, kind === 'openHat');
}

function triggerKick(context: AudioContextLike, destination: AudioNodeLike, velocity: number, now: number) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime?.(155, now);
  oscillator.frequency.exponentialRampToValueAtTime?.(48, now + 0.12);
  envelope.gain.setValueAtTime?.(0.0001, now);
  envelope.gain.exponentialRampToValueAtTime?.(velocity * 0.88, now + 0.004);
  envelope.gain.exponentialRampToValueAtTime?.(0.0001, now + 0.33);
  oscillator.connect(envelope);
  envelope.connect(destination);
  startAndClean(context, [oscillator], [envelope], now, 0.36);
}

function triggerSnare(context: AudioContextLike, destination: AudioNodeLike, velocity: number, now: number) {
  const noise = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const noiseEnvelope = context.createGain();
  noise.buffer = getNoiseBuffer(context);
  noise.loop = true;
  filter.type = 'bandpass';
  filter.frequency.value = 2_200;
  filter.Q.value = 0.75;
  noiseEnvelope.gain.setValueAtTime?.(0.0001, now);
  noiseEnvelope.gain.exponentialRampToValueAtTime?.(velocity * 0.46, now + 0.003);
  noiseEnvelope.gain.exponentialRampToValueAtTime?.(0.0001, now + 0.19);
  noise.connect(filter);
  filter.connect(noiseEnvelope);
  noiseEnvelope.connect(destination);

  const tone = context.createOscillator();
  const toneEnvelope = context.createGain();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime?.(205, now);
  tone.frequency.exponentialRampToValueAtTime?.(125, now + 0.08);
  toneEnvelope.gain.setValueAtTime?.(0.0001, now);
  toneEnvelope.gain.exponentialRampToValueAtTime?.(velocity * 0.22, now + 0.002);
  toneEnvelope.gain.exponentialRampToValueAtTime?.(0.0001, now + 0.095);
  tone.connect(toneEnvelope);
  toneEnvelope.connect(destination);
  startAndClean(context, [noise, tone], [filter, noiseEnvelope, toneEnvelope], now, 0.22);
}

function triggerHat(context: AudioContextLike, destination: AudioNodeLike, velocity: number, now: number, open: boolean) {
  const noise = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  const duration = open ? 0.34 : 0.075;
  noise.buffer = getNoiseBuffer(context);
  noise.loop = true;
  filter.type = 'highpass';
  filter.frequency.value = open ? 5_400 : 7_200;
  filter.Q.value = 0.7;
  envelope.gain.setValueAtTime?.(0.0001, now);
  envelope.gain.exponentialRampToValueAtTime?.(velocity * (open ? 0.22 : 0.16), now + 0.002);
  envelope.gain.exponentialRampToValueAtTime?.(0.0001, now + duration);
  noise.connect(filter);
  filter.connect(envelope);
  envelope.connect(destination);
  startAndClean(context, [noise], [filter, envelope], now, duration + 0.03);
}

function getNoiseBuffer(context: AudioContextLike): AudioBufferLike {
  const cached = noiseBuffers.get(context);
  if (cached) return cached;
  const buffer = context.createBuffer(1, Math.max(1, Math.floor(context.sampleRate * 0.5)), context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < samples.length; index += 1) {
    samples[index] = Math.random() * 2 - 1;
  }
  noiseBuffers.set(context, buffer);
  return buffer;
}

function startAndClean(
  context: AudioContextLike,
  sources: Array<OscillatorNodeLike | ReturnType<AudioContextLike['createBufferSource']>>,
  nodes: Array<AudioNodeLike | GainNodeLike>,
  now: number,
  duration: number,
) {
  for (const source of sources) source.start(now);
  for (const source of sources) {
    try { source.stop(now + duration); } catch { /* The hit has already stopped. */ }
  }
  setTimeout(() => {
    for (const source of sources) {
      try { source.disconnect(); } catch { /* The hit has already disconnected. */ }
    }
    for (const node of nodes) {
      try { node.disconnect(); } catch { /* The hit has already disconnected. */ }
    }
  }, Math.ceil((duration + 0.1) * 1_000));
}
