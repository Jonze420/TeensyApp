import type { FxState } from '@/constants/studio';

export type PedalboardSettings = {
  fx: FxState;
  busMode: 'SYNTH_ONLY' | 'GUITAR_LINE' | 'HYBRID_MIX';
  trimGain: number;
  masterVolume: number;
};

export interface AudioParamLike {
  value: number;
  setTargetAtTime?(value: number, startTime: number, timeConstant: number): unknown;
  cancelScheduledValues?(startTime: number): unknown;
  setValueAtTime?(value: number, startTime: number): unknown;
  exponentialRampToValueAtTime?(value: number, endTime: number): unknown;
}

export interface AudioNodeLike {
  connect(destination: AudioNodeLike | AudioParamLike): unknown;
  disconnect(): void;
}

export interface GainNodeLike extends AudioNodeLike {
  gain: AudioParamLike;
}

export interface OscillatorNodeLike extends AudioNodeLike {
  frequency: AudioParamLike;
  type: OscillatorType;
  start(when?: number): void;
  stop(when?: number): void;
}

export interface WaveShaperNodeLike extends AudioNodeLike {
  curve: Float32Array | null;
  oversample: OverSampleType;
}

export interface DelayNodeLike extends AudioNodeLike {
  delayTime: AudioParamLike;
}

export interface StereoPannerNodeLike extends AudioNodeLike {
  pan: AudioParamLike;
}

export interface ConvolverNodeLike extends AudioNodeLike {
  buffer: AudioBufferLike | null;
}

export interface AudioBufferLike {
  readonly length: number;
  readonly numberOfChannels: number;
  readonly sampleRate: number;
  getChannelData(channel: number): Float32Array;
}

export interface AudioBufferSourceNodeLike extends AudioNodeLike {
  buffer: AudioBufferLike | null;
  loop: boolean;
  loopStart: number;
  loopEnd: number;
  start(when?: number, offset?: number, duration?: number): void;
  stop(when?: number): void;
}

export interface AudioContextLike {
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly state: string;
  readonly destination: AudioNodeLike;
  resume(): Promise<unknown>;
  createGain(): GainNodeLike;
  createOscillator(): OscillatorNodeLike;
  createWaveShaper(): WaveShaperNodeLike;
  createDelay(maxDelayTime?: number): DelayNodeLike;
  createStereoPanner(): StereoPannerNodeLike;
  createConvolver(): ConvolverNodeLike;
  createBiquadFilter(): BiquadFilterNodeLike;
  createBuffer(numberOfChannels: number, length: number, sampleRate: number): AudioBufferLike;
  createBufferSource(): AudioBufferSourceNodeLike;
}

export interface BiquadFilterNodeLike extends AudioNodeLike {
  type: BiquadFilterType;
  frequency: AudioParamLike;
  Q: AudioParamLike;
}

export interface SynthParamsLike {
  osc1Wave: number;
  osc2Wave: number;
  osc2Interval: number;
  osc2Detune: number;
  oscMix: number;
  cutoff: number;
  resonance: number;
  ampAttack: number;
  ampDecay: number;
  ampSustain: number;
  ampRelease: number;
}

export type SynthVoice = {
  oscillators: OscillatorNodeLike[];
  envelope: GainNodeLike;
};

export const PEDALBOARD_SIGNAL_ORDER = [
  'trim',
  'overdrive',
  'stereo chorus',
  'reverb',
  'master',
  'output limiter',
] as const;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

export function createOverdriveCurve(drive: number, length = 2049): Float32Array {
  const curve = new Float32Array(length);
  const amount = 1 + clamp(drive, 0, 100) * 0.2;
  const normalization = Math.atan(amount);
  for (let index = 0; index < length; index += 1) {
    const input = (index * 2) / (length - 1) - 1;
    curve[index] = Math.atan(amount * input) / normalization;
  }
  return curve;
}

export function createLimiterCurve(length = 2049): Float32Array {
  const curve = new Float32Array(length);
  const ceiling = 10 ** (-0.5 / 20);
  const knee = 0.78;
  const curveRange = ceiling - knee;
  const normalization = 1 - Math.exp(-7);
  for (let index = 0; index < length; index += 1) {
    const input = (index * 2) / (length - 1) - 1;
    const magnitude = Math.abs(input);
    const limited = magnitude <= knee
      ? magnitude
      : knee + curveRange * (1 - Math.exp(-7 * (magnitude - knee) / (1 - knee))) / normalization;
    curve[index] = Math.sign(input) * Math.min(ceiling, limited);
  }
  return curve;
}

function createReverbImpulse(context: AudioContextLike, decay: number): AudioBufferLike {
  const duration = 0.18 + clamp(decay, 0, 100) / 100 * 2.6;
  const frames = Math.max(1, Math.floor(context.sampleRate * duration));
  const impulse = context.createBuffer(2, frames, context.sampleRate);
  const decayShape = 1.2 + clamp(decay, 0, 100) / 18;
  let seed = 0x4f1bbcdc;

  for (let channel = 0; channel < 2; channel += 1) {
    const samples = impulse.getChannelData(channel);
    for (let index = 0; index < frames; index += 1) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const noise = (seed >>> 0) / 0xffffffff * 2 - 1;
      const envelope = Math.pow(1 - index / frames, decayShape);
      const channelSpread = channel === 0 ? 1 : 0.94;
      samples[index] = noise * envelope * channelSpread;
    }
  }
  return impulse;
}

export function createPedalboardGraph(context: AudioContextLike, initial: PedalboardSettings) {
  const synthInput = context.createGain();
  const micInput = context.createGain();
  const loopInput = context.createGain();
  const trim = context.createGain();

  const overdriveInput = context.createGain();
  const overdriveDry = context.createGain();
  const overdriveWet = context.createGain();
  const overdriveShaper = context.createWaveShaper();
  const overdriveOutput = context.createGain();

  const chorusInput = context.createGain();
  const chorusDry = context.createGain();
  const chorusWetLeft = context.createGain();
  const chorusWetRight = context.createGain();
  const chorusDelayLeft = context.createDelay(0.08);
  const chorusDelayRight = context.createDelay(0.08);
  const chorusPanLeft = context.createStereoPanner();
  const chorusPanRight = context.createStereoPanner();
  const chorusModulator = context.createOscillator();
  const chorusDepthLeft = context.createGain();
  const chorusDepthRight = context.createGain();
  const chorusOutput = context.createGain();

  const reverbInput = context.createGain();
  const reverbDry = context.createGain();
  const reverbWet = context.createGain();
  const reverbConvolver = context.createConvolver();
  const reverbOutput = context.createGain();

  const master = context.createGain();
  const limiter = context.createWaveShaper();

  synthInput.gain.value = 1;
  micInput.gain.value = 0;
  loopInput.gain.value = 1;
  synthInput.connect(trim);
  micInput.connect(trim);
  loopInput.connect(trim);
  trim.connect(overdriveInput);

  overdriveInput.connect(overdriveDry);
  overdriveDry.connect(overdriveOutput);
  overdriveInput.connect(overdriveShaper);
  overdriveShaper.connect(overdriveWet);
  overdriveWet.connect(overdriveOutput);
  overdriveOutput.connect(chorusInput);

  chorusInput.connect(chorusDry);
  chorusDry.connect(chorusOutput);
  chorusInput.connect(chorusDelayLeft);
  chorusInput.connect(chorusDelayRight);
  chorusDelayLeft.connect(chorusPanLeft);
  chorusDelayRight.connect(chorusPanRight);
  chorusPanLeft.connect(chorusWetLeft);
  chorusPanRight.connect(chorusWetRight);
  chorusWetLeft.connect(chorusOutput);
  chorusWetRight.connect(chorusOutput);
  chorusModulator.connect(chorusDepthLeft);
  chorusModulator.connect(chorusDepthRight);
  chorusDepthLeft.connect(chorusDelayLeft.delayTime);
  chorusDepthRight.connect(chorusDelayRight.delayTime);
  chorusModulator.start();
  chorusPanLeft.pan.value = -1;
  chorusPanRight.pan.value = 1;
  chorusDelayLeft.delayTime.value = 0.014;
  chorusDelayRight.delayTime.value = 0.021;
  chorusOutput.connect(reverbInput);

  reverbInput.connect(reverbDry);
  reverbDry.connect(reverbOutput);
  reverbInput.connect(reverbConvolver);
  reverbConvolver.connect(reverbWet);
  reverbWet.connect(reverbOutput);
  reverbOutput.connect(master);
  master.connect(limiter);
  limiter.connect(context.destination);

  const stageInputs = [trim, overdriveInput, chorusInput, reverbInput, master, limiter];
  const stageOutputs = [trim, overdriveOutput, chorusOutput, reverbOutput, master, limiter];
  let previousDecay = -1;
  let monitoring = false;
  let currentBusMode = initial.busMode;

  const configure = (settings: PedalboardSettings) => {
    const fx = settings.fx;
    currentBusMode = settings.busMode;
    const overdriveMix = fx.odEnabled ? clamp(fx.odMix, 0, 100) / 100 : 0;
    const chorusMix = fx.chorusEnabled ? clamp(fx.chorusMix, 0, 100) / 100 : 0;
    const reverbMix = fx.reverbEnabled ? clamp(fx.reverbMix, 0, 100) / 100 : 0;

    synthInput.gain.value = settings.busMode === 'GUITAR_LINE' ? 0 : 1;
    micInput.gain.value = monitoring && settings.busMode !== 'SYNTH_ONLY' ? 0.2 : 0;
    trim.gain.value = clamp(settings.trimGain / 100, 0, 1.2);
    overdriveDry.gain.value = 1 - overdriveMix;
    overdriveWet.gain.value = overdriveMix;
    overdriveShaper.curve = createOverdriveCurve(fx.odEnabled ? fx.odDrive : 0);
    overdriveShaper.oversample = '4x';

    chorusDry.gain.value = 1 - chorusMix;
    chorusWetLeft.gain.value = chorusMix * 0.5;
    chorusWetRight.gain.value = chorusMix * 0.5;
    chorusModulator.frequency.value = 0.08 + clamp(fx.chorusRate, 0, 100) / 100 * 4.92;
    const modulationDepth = 0.002 + clamp(fx.chorusRate, 0, 100) / 100 * 0.008;
    chorusDepthLeft.gain.value = modulationDepth;
    chorusDepthRight.gain.value = -modulationDepth;

    reverbDry.gain.value = 1 - reverbMix;
    reverbWet.gain.value = reverbMix;
    if (previousDecay !== fx.reverbDecay) {
      reverbConvolver.buffer = createReverbImpulse(context, fx.reverbDecay);
      previousDecay = fx.reverbDecay;
    }
    master.gain.value = clamp(settings.masterVolume / 100, 0, 1);
    limiter.curve = createLimiterCurve();
    limiter.oversample = '4x';
  };

  configure(initial);

  return {
    context,
    synthInput,
    micInput,
      loopInput,
    stageInputs,
    stageOutputs,
    controls: {
      trim,
      overdriveDry,
      overdriveWet,
      overdriveShaper,
      chorusDry,
      chorusWetLeft,
      chorusWetRight,
      chorusModulator,
      reverbDry,
      reverbWet,
      reverbConvolver,
      master,
      limiter,
    },
    configure,
    setMicrophoneMonitoring(enabled: boolean) {
      monitoring = enabled;
      micInput.gain.value = enabled && currentBusMode !== 'SYNTH_ONLY' ? 0.2 : 0;
    },
    dispose() {
      chorusModulator.stop();
      for (const node of [
        synthInput, micInput, loopInput, trim,
        overdriveInput, overdriveDry, overdriveWet, overdriveShaper, overdriveOutput,
        chorusInput, chorusDry, chorusWetLeft, chorusWetRight, chorusDelayLeft,
        chorusDelayRight, chorusPanLeft, chorusPanRight, chorusModulator,
        chorusDepthLeft, chorusDepthRight, chorusOutput,
        reverbInput, reverbDry, reverbWet, reverbConvolver, reverbOutput,
        master, limiter,
      ]) {
        try { node.disconnect(); } catch { /* The platform may already have disconnected it. */ }
      }
    },
  };
}

export function createSynthVoice(
  context: AudioContextLike,
  destination: AudioNodeLike,
  midi: number,
  params: SynthParamsLike,
  velocity = 0.8,
): SynthVoice {
  const now = context.currentTime;
  const filter = context.createBiquadFilter();
  const envelope = context.createGain();
  filter.type = 'lowpass';
  filter.frequency.value = clamp(params.cutoff, 80, 16000);
  filter.Q.value = clamp(params.resonance, 0.1, 20);
  envelope.gain.value = 0.0001;
  filter.connect(envelope);
  envelope.connect(destination);

  const frequency = 440 * Math.pow(2, (midi - 69) / 12);
  const secondFrequency = frequency * Math.pow(2, params.osc2Interval / 12) * Math.pow(2, params.osc2Detune / 1200);
  const mix = clamp(params.oscMix, 0, 1);
  const oscillators = [params.osc1Wave, params.osc2Wave].map((wave, index) => {
    const oscillator = context.createOscillator();
    oscillator.type = oscillatorType(wave);
    oscillator.frequency.value = index === 0 ? frequency : secondFrequency;
    const oscillatorGain = context.createGain();
    oscillatorGain.gain.value = index === 0 ? Math.sqrt(1 - mix) : Math.sqrt(mix);
    oscillator.connect(oscillatorGain);
    oscillatorGain.connect(filter);
    oscillator.start();
    return oscillator;
  });

  const attack = Math.max(0.005, params.ampAttack);
  const decay = Math.max(0.01, params.ampDecay);
  const sustain = clamp(params.ampSustain, 0.02, 1) * clamp(velocity, 0, 1);
  const attackLevel = Math.max(0.03, velocity);
  const sustainLevel = Math.max(0.02, sustain);
  envelope.gain.cancelScheduledValues?.(now);
  envelope.gain.setValueAtTime?.(0.0001, now);
  envelope.gain.exponentialRampToValueAtTime?.(attackLevel, now + attack);
  envelope.gain.exponentialRampToValueAtTime?.(sustainLevel, now + attack + decay);
  if (!envelope.gain.exponentialRampToValueAtTime) {
    envelope.gain.setTargetAtTime?.(attackLevel, now, attack);
    envelope.gain.setTargetAtTime?.(sustainLevel, now + attack, decay);
  }
  return { oscillators, envelope };
}

export function releaseSynthVoice(context: AudioContextLike, voice: SynthVoice, release: number): void {
  const now = context.currentTime;
  const releaseDuration = clamp(release, 0.01, 4);
  voice.envelope.gain.cancelScheduledValues?.(now);
  voice.envelope.gain.setValueAtTime?.(Math.max(0.0001, voice.envelope.gain.value), now);
  voice.envelope.gain.exponentialRampToValueAtTime?.(0.0001, now + releaseDuration);
  if (!voice.envelope.gain.exponentialRampToValueAtTime) {
    voice.envelope.gain.setTargetAtTime?.(0.0001, now, releaseDuration);
  }
  for (const oscillator of voice.oscillators) {
    try { oscillator.stop(now + releaseDuration + 0.02); } catch { /* The oscillator was already released. */ }
  }
}

function oscillatorType(wave: number): OscillatorType {
  if (wave === 16 || wave === 3 || wave === 15) return 'sine';
  if (wave === 2 || wave === 7 || wave === 8) return 'square';
  if (wave === 4 || wave === 5 || wave === 6 || wave === 9 || wave === 10) return 'triangle';
  return 'sawtooth';
}
