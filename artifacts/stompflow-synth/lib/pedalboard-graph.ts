import type { FxState, WheelAssignments } from '@/constants/studio';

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

export interface AnalyserNodeLike extends AudioNodeLike {
  fftSize: number;
  getFloatTimeDomainData(samples: Float32Array): void;
}

export type AudioMeterFrame = {
  samples: number[];
  peak: number;
  rms: number;
};

export interface GainNodeLike extends AudioNodeLike {
  gain: AudioParamLike;
}

export interface OscillatorNodeLike extends AudioNodeLike {
  frequency: AudioParamLike;
  type: OscillatorType;
  setPeriodicWave?(wave: PeriodicWaveLike): void;
  start(when?: number): void;
  stop(when?: number): void;
}

export type PeriodicWaveLike = object;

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
  createAnalyser?(options?: { fftSize?: number; smoothingTimeConstant?: number }): AnalyserNodeLike;
  createPeriodicWave?(
    real: Float32Array,
    imag: Float32Array,
    constraints: boolean | { disableNormalization?: boolean },
  ): PeriodicWaveLike;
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
  noiseLevel: number;
  cutoff: number;
  resonance: number;
  filterEnvAmount: number;
  filterAttack: number;
  filterDecay: number;
  filterSustain: number;
  filterRelease: number;
  ampAttack: number;
  ampDecay: number;
  ampSustain: number;
  ampRelease: number;
  mgFreq: number;
  mgPitchDepth: number;
  mgFilterDepth: number;
  delayTime: number;
  delayFeedback: number;
  delayMix: number;
}

export type SynthVoice = {
  oscillators: OscillatorNodeLike[];
  oscillatorBaseFrequencies: number[];
  noiseSources: AudioBufferSourceNodeLike[];
  modulators: OscillatorNodeLike[];
  pitchModGains: GainNodeLike[];
  filterModGain: GainNodeLike | null;
  wheelFilter: BiquadFilterNodeLike;
  basePitchDepth: number;
  baseFilterDepth: number;
  baseDelayMix: number;
  delayDryGain: GainNodeLike | null;
  delayWetGain: GainNodeLike | null;
  envelope: GainNodeLike;
  filter: BiquadFilterNodeLike;
  baseCutoff: number;
  filterRelease: number;
  filterEnvAmount: number;
  filterAttack: number;
  filterDecay: number;
  filterSustain: number;
  startedAt: number;
  attackSeconds: number;
  decaySeconds: number;
  attackLevel: number;
  sustainLevel: number;
  delayNodes: AudioNodeLike[];
  delayFeedback: GainNodeLike | null;
  delayFeedbackLevel: number;
  delayTimeSeconds: number;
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
  const analyser = context.createAnalyser?.({ fftSize: 256, smoothingTimeConstant: 0.5 }) ?? null;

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
  if (analyser) {
    limiter.connect(analyser);
    analyser.connect(context.destination);
  } else {
    limiter.connect(context.destination);
  }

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
    readOutputMeter(): AudioMeterFrame | null {
      if (!analyser) return null;
      const raw = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(raw);
      const peak = raw.reduce((maximum, sample) => Math.max(maximum, Math.abs(sample)), 0);
      const rms = Math.sqrt(raw.reduce((sum, sample) => sum + sample * sample, 0) / Math.max(1, raw.length));
      const sampleCount = 96;
      const samples = Array.from({ length: sampleCount }, (_, index) => {
        const sourceIndex = Math.floor(index * raw.length / sampleCount);
        return raw[sourceIndex] ?? 0;
      });
      return { samples, peak, rms };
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
        master, limiter, ...(analyser ? [analyser] : []),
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
  const wheelFilter = context.createBiquadFilter();
  const envelope = context.createGain();
  const baseCutoff = clamp(params.cutoff, 80, 16_000);
  filter.type = 'lowpass';
  filter.frequency.value = baseCutoff;
  filter.Q.value = clamp(params.resonance, 0.1, 20);
  wheelFilter.type = 'lowpass';
  wheelFilter.frequency.value = 16_000;
  wheelFilter.Q.value = 0.1;
  envelope.gain.value = 0.0001;
  filter.connect(wheelFilter);
  wheelFilter.connect(envelope);

  const frequency = 440 * Math.pow(2, (midi - 69) / 12);
  const secondFrequency = frequency * Math.pow(2, params.osc2Interval / 12) * Math.pow(2, params.osc2Detune / 1200);
  const mix = clamp(params.oscMix, 0, 1);
  const oscillators = [params.osc1Wave, params.osc2Wave].map((wave, index) => {
    const oscillator = context.createOscillator();
    const periodicWave = createVoiceWave(context, wave);
    if (periodicWave && oscillator.setPeriodicWave) oscillator.setPeriodicWave(periodicWave);
    else oscillator.type = oscillatorType(wave);
    oscillator.frequency.value = index === 0 ? frequency : secondFrequency;
    const oscillatorGain = context.createGain();
    oscillatorGain.gain.value = index === 0 ? Math.sqrt(1 - mix) : Math.sqrt(mix);
    oscillator.connect(oscillatorGain);
    oscillatorGain.connect(filter);
    oscillator.start();
    return oscillator;
  });
  const oscillatorBaseFrequencies = [frequency, secondFrequency];

  const noiseSources: AudioBufferSourceNodeLike[] = [];
  const noiseDb = clamp(params.noiseLevel, -60, -6);
  if (noiseDb > -59.5) {
    const noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const noise = noiseBuffer.getChannelData(0);
    for (let index = 0; index < noise.length; index += 1) noise[index] = Math.random() * 2 - 1;
    const noiseSource = context.createBufferSource();
    const noiseGain = context.createGain();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;
    noiseGain.gain.value = Math.pow(10, noiseDb / 20);
    noiseSource.connect(noiseGain);
    noiseGain.connect(filter);
    noiseSource.start();
    noiseSources.push(noiseSource);
  }

  const modulators: OscillatorNodeLike[] = [];
  const pitchModGains: GainNodeLike[] = [];
  let filterModGain: GainNodeLike | null = null;
  const lfoFrequency = clamp(params.mgFreq, 0, 20);
  const pitchDepth = clamp(params.mgPitchDepth, 0, 100);
  const filterDepth = clamp(params.mgFilterDepth, 0, 4_000);
  if (lfoFrequency > 0) {
    const lfo = context.createOscillator();
    filterModGain = context.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = lfoFrequency;
    for (const [index, oscillator] of oscillators.entries()) {
      const baseFrequency = oscillatorBaseFrequencies[index];
      const depth = context.createGain();
      depth.gain.value = baseFrequency * pitchDepth / 1_200;
      lfo.connect(depth);
      depth.connect(oscillator.frequency);
      pitchModGains.push(depth);
    }
    filterModGain.gain.value = filterDepth;
    lfo.connect(filterModGain);
    filterModGain.connect(filter.frequency);
    lfo.start();
    modulators.push(lfo);
  }

  const delayNodes: AudioNodeLike[] = [];
  let delayFeedback: GainNodeLike | null = null;
  let delayDryGain: GainNodeLike | null = null;
  let delayWetGain: GainNodeLike | null = null;
  const delayTimeSeconds = clamp(params.delayTime, 0, 1.2);
  const delayFeedbackLevel = clamp(params.delayFeedback, 0, 0.8);
  const delayMix = clamp(params.delayMix, 0, 1);
  if (delayTimeSeconds > 0.005) {
    const dry = context.createGain();
    const delay = context.createDelay(1.5);
    const wet = context.createGain();
    delayDryGain = dry;
    delayWetGain = wet;
    delayFeedback = context.createGain();
    dry.gain.value = 1 - delayMix;
    delay.delayTime.value = delayTimeSeconds;
    wet.gain.value = delayMix;
    delayFeedback.gain.value = delayFeedbackLevel;
    envelope.connect(dry);
    dry.connect(destination);
    envelope.connect(delay);
    delay.connect(wet);
    wet.connect(destination);
    delay.connect(delayFeedback);
    delayFeedback.connect(delay);
    delayNodes.push(dry, delay, wet, delayFeedback);
  } else {
    envelope.connect(destination);
  }

  const filterAttack = Math.max(0.005, params.filterAttack);
  const filterDecay = Math.max(0.01, params.filterDecay);
  const filterEnvAmount = clamp(params.filterEnvAmount, -12, 12);
  const filterSustain = clamp(params.filterSustain, 0, 1);
  const filterPeak = clamp(baseCutoff * Math.pow(2, filterEnvAmount / 4), 80, 16_000);
  const filterSustainHz = clamp(baseCutoff + (filterPeak - baseCutoff) * filterSustain, 80, 16_000);
  filter.frequency.cancelScheduledValues?.(now);
  filter.frequency.setValueAtTime?.(baseCutoff, now);
  filter.frequency.exponentialRampToValueAtTime?.(filterPeak, now + filterAttack);
  filter.frequency.exponentialRampToValueAtTime?.(filterSustainHz, now + filterAttack + filterDecay);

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
  return {
    oscillators,
    oscillatorBaseFrequencies,
    noiseSources,
    modulators,
    pitchModGains,
    filterModGain,
    wheelFilter,
    basePitchDepth: pitchDepth,
    baseFilterDepth: filterDepth,
    baseDelayMix: delayMix,
    delayDryGain,
    delayWetGain,
    envelope,
    filter,
    baseCutoff,
    filterRelease: Math.max(0.01, params.filterRelease),
    filterEnvAmount,
    filterAttack,
    filterDecay,
    filterSustain,
    startedAt: now,
    attackSeconds: attack,
    decaySeconds: decay,
    attackLevel,
    sustainLevel,
    delayNodes,
    delayFeedback,
    delayFeedbackLevel,
    delayTimeSeconds,
  };
}

export type PerformanceWheelState = {
  pitchValue: number;
  modulationValue: number;
  bendRange: number;
  assignments: WheelAssignments;
};

export function setSynthVoicePerformanceControls(
  context: AudioContextLike,
  voice: SynthVoice,
  controls: PerformanceWheelState,
): void {
  const pitchValue = clamp(controls.pitchValue, 0, 1);
  const modulationValue = clamp(controls.modulationValue, 0, 1);
  const bendRange = clamp(controls.bendRange, 1, 24);
  const pitchSemitones = (pitchValue - 0.5) * 2 * bendRange;
  const now = context.currentTime;

  voice.oscillators.forEach((oscillator, index) => {
    const semitones = controls.assignments.pitch === 'pitch_bend'
      || (controls.assignments.pitch === 'osc2_tune' && index === 1)
      ? pitchSemitones
      : 0;
    const frequency = voice.oscillatorBaseFrequencies[index] * Math.pow(2, semitones / 12);
    oscillator.frequency.setValueAtTime?.(frequency, now);
    if (!oscillator.frequency.setValueAtTime) oscillator.frequency.value = frequency;
    const pitchDepth = voice.basePitchDepth + (controls.assignments.modulation === 'lfo_pitch' ? modulationValue * 50 : 0);
    const gain = voice.pitchModGains[index];
    if (gain) gain.gain.setTargetAtTime?.(voice.oscillatorBaseFrequencies[index] * pitchDepth / 1_200, now, 0.015);
  });

  const filterDepth = voice.baseFilterDepth + (controls.assignments.modulation === 'lfo_filter' ? modulationValue * 800 : 0);
  voice.filterModGain?.gain.setTargetAtTime?.(filterDepth, now, 0.015);

  const pitchCutoffFactor = controls.assignments.pitch === 'filter_cutoff'
    ? Math.pow(2, pitchSemitones / 12)
    : 1;
  const modCutoff = controls.assignments.modulation === 'filter_cutoff'
    ? voice.baseCutoff + (16_000 - voice.baseCutoff) * modulationValue
    : voice.baseCutoff;
  const wheelCutoff = clamp(modCutoff * pitchCutoffFactor, 80, 16_000);
  voice.wheelFilter.frequency.setTargetAtTime?.(wheelCutoff, now, 0.015);
  voice.wheelFilter.Q.setTargetAtTime?.(
    controls.assignments.modulation === 'resonance' ? 0.1 + modulationValue * 14.9 : 0.1,
    now,
    0.015,
  );

  if (voice.delayDryGain && voice.delayWetGain) {
    const delayMix = controls.assignments.modulation === 'delay_mix'
      ? voice.baseDelayMix + (1 - voice.baseDelayMix) * modulationValue
      : voice.baseDelayMix;
    voice.delayDryGain.gain.setTargetAtTime?.(1 - delayMix, now, 0.015);
    voice.delayWetGain.gain.setTargetAtTime?.(delayMix, now, 0.015);
  }
}

export function releaseSynthVoice(context: AudioContextLike, voice: SynthVoice, release: number): void {
  const now = context.currentTime;
  const releaseDuration = clamp(release, 0.01, 4);
  const envelopeLevel = estimateEnvelopeLevel(voice, now);
  voice.envelope.gain.cancelScheduledValues?.(now);
  voice.envelope.gain.setValueAtTime?.(envelopeLevel, now);
  voice.envelope.gain.exponentialRampToValueAtTime?.(0.0001, now + releaseDuration);
  if (!voice.envelope.gain.exponentialRampToValueAtTime) {
    voice.envelope.gain.setTargetAtTime?.(0.0001, now, releaseDuration);
  }
  voice.filter.frequency.cancelScheduledValues?.(now);
  voice.filter.frequency.setValueAtTime?.(Math.max(80, voice.filter.frequency.value), now);
  voice.filter.frequency.exponentialRampToValueAtTime?.(voice.baseCutoff, now + voice.filterRelease);
  for (const oscillator of voice.oscillators) {
    try { oscillator.stop(now + releaseDuration + 0.02); } catch { /* The oscillator was already released. */ }
  }
  for (const source of voice.noiseSources) {
    try { source.stop(now + releaseDuration + 0.02); } catch { /* The source was already released. */ }
  }
  const delayTailSeconds = delayTailDuration(voice.delayTimeSeconds, voice.delayFeedbackLevel);
  if (voice.delayFeedback && voice.delayNodes.length > 0) {
    voice.delayFeedback.gain.cancelScheduledValues?.(now);
    voice.delayFeedback.gain.setValueAtTime?.(voice.delayFeedbackLevel, now);
    voice.delayFeedback.gain.setValueAtTime?.(0, now + delayTailSeconds);
    setTimeout(() => voice.delayNodes.forEach((node) => {
      try { node.disconnect(); } catch { /* Tail nodes may already be disconnected. */ }
    }), Math.ceil((delayTailSeconds + 0.1) * 1000));
  }
  for (const modulator of voice.modulators) {
    try { modulator.stop(now + Math.min(releaseDuration, 0.25)); } catch { /* The LFO was already released. */ }
  }
}

function oscillatorType(wave: number): OscillatorType {
  if (wave === 16 || wave === 3 || wave === 15) return 'sine';
  if (wave === 2 || wave === 7 || wave === 8) return 'square';
  if (wave === 4 || wave === 5 || wave === 6 || wave === 9 || wave === 10) return 'triangle';
  return 'sawtooth';
}

function createVoiceWave(context: AudioContextLike, wave: number): PeriodicWaveLike | null {
  if (!context.createPeriodicWave) return null;
  const real = new Float32Array(17);
  const imag = new Float32Array(17);
  for (let harmonic = 1; harmonic < imag.length; harmonic += 1) {
    imag[harmonic] = harmonicLevel(wave, harmonic);
  }
  try {
    return context.createPeriodicWave(real, imag, { disableNormalization: false });
  } catch {
    try {
      return context.createPeriodicWave(real, imag, false);
    } catch {
      return null;
    }
  }
}

function harmonicLevel(wave: number, harmonic: number): number {
  const n = harmonic;
  switch (Math.round(wave)) {
    case 1: return 1 / n;
    case 2: return n % 2 ? 1 / n : 0;
    case 3: return n % 2 ? (Math.floor(n / 2) % 2 ? -1 : 1) / (n * n) : 0;
    case 4: return n === 1 ? 1 : 0;
    case 5: return Math.sin(Math.PI * n / 4) / n;
    case 6: return Math.sin(Math.PI * n / 8) / n;
    case 7: return n % 2 ? 1 / Math.sqrt(n) : 0;
    case 8: return Math.pow(n, -1.45);
    case 9: return (n % 2 ? 1 : 0.45) / n;
    case 10: return Math.exp(-n / 8) / Math.sqrt(n);
    case 11: return [1, 0.35, 0.72, 0.18, 0.5, 0.14, 0.34, 0.1, 0.28, 0.08, 0.21, 0.07, 0.16, 0.05, 0.12, 0.04][n - 1] ?? 0;
    case 12: return n % 3 ? Math.pow(n, -0.72) : 0.08 / n;
    case 13: return n <= 8 ? 1 / n : 0;
    case 14: return n === 1 ? 1 : n === 2 ? 0.42 : n % 2 ? 0.24 / n : 0.08 / n;
    case 15: return (n % 2 ? 1 : -0.7) / Math.sqrt(n);
    case 16: return n === 1 ? 1 : n === 2 ? 0.22 : n === 3 ? 0.11 : 0;
    default: return n % 2 ? 1 / n : 0;
  }
}

function estimateEnvelopeLevel(voice: SynthVoice, now: number): number {
  const elapsed = Math.max(0, now - voice.startedAt);
  if (elapsed < voice.attackSeconds) {
    const progress = elapsed / voice.attackSeconds;
    return Math.max(0.0001, 0.0001 * Math.pow(voice.attackLevel / 0.0001, progress));
  }
  if (elapsed < voice.attackSeconds + voice.decaySeconds) {
    const progress = (elapsed - voice.attackSeconds) / voice.decaySeconds;
    return Math.max(0.0001, voice.attackLevel * Math.pow(voice.sustainLevel / voice.attackLevel, progress));
  }
  return Math.max(0.0001, voice.sustainLevel);
}

function delayTailDuration(delayTime: number, feedback: number): number {
  if (delayTime <= 0.005 || feedback <= 0.005) return 0.1;
  const echoes = Math.min(16, Math.ceil(Math.log(0.001) / Math.log(feedback)));
  return clamp(delayTime * echoes, 0.1, 6);
}
