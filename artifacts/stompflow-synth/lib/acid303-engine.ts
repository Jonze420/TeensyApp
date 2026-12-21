import type {
  AudioContextLike,
  AudioNodeLike,
  BiquadFilterNodeLike,
  GainNodeLike,
  OscillatorNodeLike,
} from '@/lib/pedalboard-graph';

export type Acid303Voice = {
  context: AudioContextLike;
  oscillators: OscillatorNodeLike[];
  oscillatorLevels: GainNodeLike[];
  filter: BiquadFilterNodeLike;
  envelope: GainNodeLike;
};

export function createAcid303Voice(
  context: AudioContextLike,
  destination: AudioNodeLike,
  midi: number,
  velocity: number,
  accent: boolean,
): Acid303Voice {
  const now = context.currentTime;
  const frequency = midiToFrequency(midi);
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  filter.type = 'lowpass';
  filter.Q.value = accent ? 14 : 10;
  filter.frequency.value = accent ? 3_200 : 2_200;
  envelope.gain.value = 0.0001;
  filter.connect(envelope);
  envelope.connect(destination);

  const oscillatorLevels: GainNodeLike[] = [];
  const oscillators = [
    { type: 'sawtooth' as const, level: 0.76, ratio: 1 },
    { type: 'square' as const, level: 0.24, ratio: 1.002 },
  ].map(({ type, level, ratio }) => {
    const oscillator = context.createOscillator();
    const oscillatorLevel = context.createGain();
    oscillatorLevels.push(oscillatorLevel);
    oscillator.type = type;
    oscillator.frequency.value = frequency * ratio;
    oscillatorLevel.gain.value = level;
    oscillator.connect(oscillatorLevel);
    oscillatorLevel.connect(filter);
    oscillator.start(now);
    return oscillator;
  });

  const safeVelocity = Math.min(1, Math.max(0.02, velocity));
  const peak = safeVelocity * (accent ? 0.92 : 0.72);
  envelope.gain.setValueAtTime?.(0.0001, now);
  envelope.gain.exponentialRampToValueAtTime?.(peak, now + 0.006);
  envelope.gain.setTargetAtTime?.(peak * 0.66, now + 0.025, accent ? 0.045 : 0.075);
  const baseCutoff = accent ? 1_500 : 900;
  filter.frequency.setValueAtTime?.(accent ? 5_800 : 3_800, now);
  filter.frequency.exponentialRampToValueAtTime?.(baseCutoff, now + (accent ? 0.11 : 0.15));

  return { context, oscillators, oscillatorLevels, filter, envelope };
}

export function slideAcid303Voice(voice: Acid303Voice, midi: number, accent: boolean): void {
  const now = voice.context.currentTime;
  const target = midiToFrequency(midi);
  for (const oscillator of voice.oscillators) {
    const detuneRatio = oscillator.type === 'square' ? 1.002 : 1;
    oscillator.frequency.cancelScheduledValues?.(now);
    oscillator.frequency.setTargetAtTime?.(target * detuneRatio, now, 0.055);
    if (!oscillator.frequency.setTargetAtTime) oscillator.frequency.value = target * detuneRatio;
  }
  voice.filter.Q.value = accent ? 14 : 10;
  voice.filter.frequency.cancelScheduledValues?.(now);
  voice.filter.frequency.setValueAtTime?.(accent ? 5_800 : 3_800, now);
  voice.filter.frequency.exponentialRampToValueAtTime?.(accent ? 1_500 : 900, now + (accent ? 0.11 : 0.15));
}

export function releaseAcid303Voice(voice: Acid303Voice, releaseSeconds = 0.055): void {
  const now = voice.context.currentTime;
  const release = Math.min(0.5, Math.max(0.015, releaseSeconds));
  voice.envelope.gain.cancelScheduledValues?.(now);
  voice.envelope.gain.setValueAtTime?.(Math.max(0.0001, voice.envelope.gain.value), now);
  voice.envelope.gain.exponentialRampToValueAtTime?.(0.0001, now + release);
  if (!voice.envelope.gain.exponentialRampToValueAtTime) {
    voice.envelope.gain.setTargetAtTime?.(0.0001, now, release);
  }
  for (const oscillator of voice.oscillators) {
    try { oscillator.stop(now + release + 0.02); } catch { /* The voice was already released. */ }
  }
  setTimeout(() => {
    for (const oscillator of voice.oscillators) {
      try { oscillator.disconnect(); } catch { /* The voice has already disconnected. */ }
    }
    for (const oscillatorLevel of voice.oscillatorLevels) {
      try { oscillatorLevel.disconnect(); } catch { /* The voice has already disconnected. */ }
    }
    try { voice.filter.disconnect(); } catch { /* The voice has already disconnected. */ }
    try { voice.envelope.disconnect(); } catch { /* The voice has already disconnected. */ }
  }, Math.ceil((release + 0.08) * 1_000));
}

function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (Math.min(127, Math.max(0, midi)) - 69) / 12);
}
