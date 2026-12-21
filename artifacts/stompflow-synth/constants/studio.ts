export type SynthParams = {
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
  mgDelay: number;
  mgWaveform: 'sine' | 'triangle' | 'square' | 'sawtooth';
  mgPitchDepth: number;
  mgFilterDepth: number;
  delayTime: number;
  delayFeedback: number;
  delayMix: number;
};

export type VoiceEngineMode = 'DW8000_POLY' | 'AD202_MONO' | 'SUB_ACID_303' | 'TEENSY_MORPH';

export const VOICE_ENGINE_MODES: Array<{ id: VoiceEngineMode; label: string; detail: string }> = [
  { id: 'DW8000_POLY', label: 'DW-8000 POLY', detail: 'Eight-voice DWGS' },
  { id: 'AD202_MONO', label: 'AD-202 MONO', detail: 'Mono analog lead' },
  { id: 'SUB_ACID_303', label: 'SUB ACID 303', detail: 'Resonant mono bass' },
  { id: 'TEENSY_MORPH', label: 'TEENSY MORPH', detail: 'Morphing mono voice' },
];

export type SavedPatch = {
  id: string;
  bankCode: string;
  name: string;
  category: 'LEAD' | 'BASS' | 'PAD' | 'BRASS' | 'FX' | 'KEYS' | 'PLUCK' | 'USER';
  engineMode?: VoiceEngineMode;
  params: SynthParams;
  updatedAt: number;
};

export type PatternStep = {
  on: boolean;
  note: string;
  velocity: number;
  accent: boolean;
  slide: boolean;
  probability: number;
};

export type SequencerTrack = {
  id: string;
  name: string;
  kind: string;
  length: number;
  muted: boolean;
  stepIndex: number;
  steps: PatternStep[];
};

export type SavedPattern = {
  id: string;
  name: string;
  bpm: number;
  swing: number;
  tracks: SequencerTrack[];
  updatedAt: number;
};

export type LoopzLayerMetadata = {
  id: string;
  name: string;
  durationMs: number;
  sampleRate: number;
  offsetPct: number;
  volumePct: number;
  muted: boolean;
  filterHz: number;
  distortionPct: number;
  fadeInPct: number;
  fadePct: number;
  createdAt: number;
};

export type LoopzPortableLayer = LoopzLayerMetadata & {
  audioBase64: string;
};

export type FxState = {
  odEnabled: boolean;
  odDrive: number;
  odMix: number;
  chorusEnabled: boolean;
  chorusRate: number;
  chorusMix: number;
  reverbEnabled: boolean;
  reverbDecay: number;
  reverbMix: number;
};

export type MixerChannelId = 'synth' | 'acid303' | 'kick' | 'snare' | 'hats' | 'liveInput' | 'loopz';
export type MixerRoute = 'FX_BUS' | 'MASTER';
export type MixerChannelSettings = {
  levelPct: number;
  muted: boolean;
  route: MixerRoute;
};
export type MixerState = Record<MixerChannelId, MixerChannelSettings>;

export const MIXER_CHANNEL_IDS: MixerChannelId[] = [
  'synth',
  'acid303',
  'kick',
  'snare',
  'hats',
  'liveInput',
  'loopz',
];

export const DEFAULT_MIXER: MixerState = {
  synth: { levelPct: 90, muted: false, route: 'FX_BUS' },
  acid303: { levelPct: 82, muted: false, route: 'FX_BUS' },
  kick: { levelPct: 78, muted: false, route: 'MASTER' },
  snare: { levelPct: 72, muted: false, route: 'MASTER' },
  hats: { levelPct: 68, muted: false, route: 'MASTER' },
  liveInput: { levelPct: 100, muted: false, route: 'FX_BUS' },
  loopz: { levelPct: 90, muted: false, route: 'FX_BUS' },
};

export type ProjectBundle = {
  format: 'stompflow-studios-420';
  version: '4.2.0';
  projectName: string;
  exportedAt: string;
  ecosystemTargets: {
    stompFlowFx: string;
    guitarFxHub: string;
    stompLoopSync: string;
  };
  synth: {
    engine: string;
    voiceMode?: VoiceEngineMode;
    bankCode: string;
    patchName: string;
    params: SynthParams;
    bendRange: number;
  };
  arpeggiator: {
    mode: string;
    octaves: number;
    rate: string;
    quantize: string;
    latch: boolean;
    loopzSync: boolean;
  };
  sequencer: {
    bpm: number;
    ppqn: 24;
    swing: number;
    patternId: string;
    tracks: SequencerTrack[];
  };
  pedalboard: {
    busMode: 'SYNTH_ONLY' | 'GUITAR_LINE' | 'HYBRID_MIX';
    trimGainScalingPct: number;
    softLimiterDb: number;
    masterVolPct: number;
    fxChain: FxState;
    mixer?: MixerState;
  };
  loopzMetadata: {
    bars: number;
    bpm: number;
    playbackLevelPct: number;
    clickEnabled: boolean;
    hasBuffer: boolean;
    state: string;
    layers: LoopzPortableLayer[];
  };
  midiCcMap: Record<string, string>;
  uiConfig: {
    theme: string;
    scanlines: boolean;
    highGlow: boolean;
    paneOrder: string[];
    collapsedPanes: string[];
  };
};

export type StoredProject = {
  id: string;
  projectName: string;
  updatedAt: number;
  bundle: ProjectBundle;
};

export type RackPaneSize = 'standard' | 'compact' | 'tall';
export type RackLayout = {
  order: string[];
  collapsed: string[];
  sizes: Record<string, RackPaneSize>;
  halfWidth: string[];
};

export type StudioState = {
  activePatch: Omit<SavedPatch, 'updatedAt' | 'category'>;
  voiceMode: VoiceEngineMode;
  userPatches: SavedPatch[];
  bpm: number;
  swing: number;
  tracks: SequencerTrack[];
  activePatternId: string;
  activePatternName: string;
  userPatterns: SavedPattern[];
  arpMode: string;
  arpOctaves: number;
  arpRate: string;
  arpQuantize: string;
  arpLatch: boolean;
  loopzSync: boolean;
  busMode: ProjectBundle['pedalboard']['busMode'];
  trimGain: number;
  masterVolume: number;
  fx: FxState;
  mixer: MixerState;
  loopzBars: number;
  loopzBpm: number;
  loopzClickEnabled: boolean;
  loopzLevel: number;
  projectName: string;
  savedProjects: StoredProject[];
  workspaceLayouts: Record<string, RackLayout>;
};

export const DEFAULT_PARAMS: SynthParams = {
  osc1Wave: 8,
  osc2Wave: 1,
  osc2Interval: 0,
  osc2Detune: 12,
  oscMix: 0.5,
  noiseLevel: -60,
  cutoff: 1200,
  resonance: 3.5,
  filterEnvAmount: 3,
  filterAttack: 0.05,
  filterDecay: 0.6,
  filterSustain: 0.3,
  filterRelease: 0.4,
  ampAttack: 0.02,
  ampDecay: 0.4,
  ampSustain: 0.7,
  ampRelease: 0.5,
  mgFreq: 4.5,
  mgDelay: 0,
  mgWaveform: 'sine',
  mgPitchDepth: 8,
  mgFilterDepth: 150,
  delayTime: 0.015,
  delayFeedback: 0.35,
  delayMix: 0.3,
};

export function normalizeSynthParams(input: unknown): SynthParams {
  const source = typeof input === 'object' && input !== null && !Array.isArray(input)
    ? input as Partial<SynthParams>
    : {};
  return {
    ...DEFAULT_PARAMS,
    ...source,
    mgWaveform: source.mgWaveform === 'triangle' || source.mgWaveform === 'square' || source.mgWaveform === 'sawtooth'
      ? source.mgWaveform
      : 'sine',
  };
}

const withParams = (overrides: Partial<SynthParams>): SynthParams => ({
  ...DEFAULT_PARAMS,
  ...overrides,
});

export const FACTORY_PATCHES: SavedPatch[] = [
  { id: 'factory-11', bankCode: '11', name: 'ANALOG BRASS', category: 'BRASS', params: withParams({}), updatedAt: 0 },
  { id: 'factory-12', bankCode: '12', name: 'DIGITAL BELL PAD', category: 'PAD', params: withParams({ osc1Wave: 15, osc2Wave: 16, osc2Interval: 12, osc2Detune: 8, oscMix: 0.45, cutoff: 2400, resonance: 2.2, filterEnvAmount: 2, ampAttack: 0.45, ampDecay: 1.2, ampSustain: 0.8, ampRelease: 1.4, delayTime: 0.28, delayFeedback: 0.45, delayMix: 0.38 }), updatedAt: 0 },
  { id: 'factory-13', bankCode: '13', name: 'FM E. PIANO', category: 'PAD', params: withParams({ osc1Wave: 4, osc2Wave: 15, osc2Interval: 12, osc2Detune: 5, oscMix: 0.28, cutoff: 3200, resonance: 1.5, ampAttack: 0.005, ampDecay: 1.6, ampSustain: 0.15, ampRelease: 0.6, delayTime: 0.012, delayFeedback: 0.25, delayMix: 0.35 }), updatedAt: 0 },
  { id: 'factory-14', bankCode: '14', name: 'RESONANT BASS', category: 'BASS', params: withParams({ osc1Wave: 14, osc2Wave: 2, osc2Interval: -12, osc2Detune: 6, oscMix: 0.5, cutoff: 280, resonance: 8.5, filterEnvAmount: 3.8, ampAttack: 0.005, ampDecay: 0.35, ampSustain: 0.4, ampRelease: 0.2, delayTime: 0.01, delayFeedback: 0.1, delayMix: 0.1 }), updatedAt: 0 },
  { id: 'factory-15', bankCode: '15', name: 'SYNTH STRINGS', category: 'PAD', params: withParams({ osc1Wave: 10, osc2Wave: 1, osc2Detune: 18, oscMix: 0.5, cutoff: 1900, resonance: 2, ampAttack: 0.35, ampDecay: 0.8, ampSustain: 0.85, ampRelease: 0.9, delayTime: 0.018, delayFeedback: 0.4, delayMix: 0.4 }), updatedAt: 0 },
  { id: 'factory-16', bankCode: '16', name: 'FUNK CLAVINET', category: 'LEAD', params: withParams({ osc1Wave: 6, osc2Wave: 2, osc2Detune: 4, oscMix: 0.35, cutoff: 900, resonance: 5.5, filterEnvAmount: 3.2, ampAttack: 0.005, ampDecay: 0.25, ampSustain: 0.2, ampRelease: 0.15, delayTime: 0.008, delayFeedback: 0.15, delayMix: 0.2 }), updatedAt: 0 },
  { id: 'factory-17', bankCode: '17', name: 'CYBER LEAD', category: 'LEAD', params: withParams({ osc1Wave: 12, osc2Wave: 1, osc2Interval: 7, osc2Detune: 10, oscMix: 0.45, noiseLevel: -32, cutoff: 2200, resonance: 6.2, ampAttack: 0.01, ampDecay: 0.3, ampSustain: 0.8, ampRelease: 0.3, delayTime: 0.32, delayFeedback: 0.42, delayMix: 0.35 }), updatedAt: 0 },
  { id: 'factory-18', bankCode: '18', name: 'SPACE WIND', category: 'FX', params: withParams({ osc1Wave: 16, osc2Wave: 15, oscMix: 0.3, noiseLevel: -12, cutoff: 650, resonance: 11.5, ampAttack: 0.8, ampDecay: 1.5, ampSustain: 0.7, ampRelease: 1.8, mgFreq: 0.4, mgPitchDepth: 25, mgFilterDepth: 950, delayTime: 0.42, delayFeedback: 0.65, delayMix: 0.5 }), updatedAt: 0 },
  { id: 'factory-19', bankCode: '19', name: 'WARM ORGAN', category: 'KEYS', params: withParams({ osc1Wave: 13, osc2Wave: 5, osc2Detune: 0, oscMix: 0.36, cutoff: 5600, resonance: 1.2, filterEnvAmount: 0.5, ampAttack: 0.008, ampDecay: 0.16, ampSustain: 0.9, ampRelease: 0.18, mgFreq: 0, mgPitchDepth: 0, mgFilterDepth: 0, delayTime: 0.14, delayFeedback: 0.18, delayMix: 0.12 }), updatedAt: 0 },
  { id: 'factory-20', bankCode: '20', name: 'PULSE PLUCK', category: 'PLUCK', params: withParams({ osc1Wave: 6, osc2Wave: 7, osc2Interval: 12, osc2Detune: 4, oscMix: 0.6, cutoff: 2600, resonance: 3.5, filterEnvAmount: 5.5, filterAttack: 0.005, filterDecay: 0.18, filterSustain: 0.12, ampAttack: 0.005, ampDecay: 0.32, ampSustain: 0.12, ampRelease: 0.25, mgFreq: 0, mgPitchDepth: 0, mgFilterDepth: 0, delayTime: 0.15, delayFeedback: 0.2, delayMix: 0.17 }), updatedAt: 0 },
  { id: 'factory-21', bankCode: '21', name: 'GLASS KEYS', category: 'KEYS', params: withParams({ osc1Wave: 11, osc2Wave: 16, osc2Interval: 12, osc2Detune: 3, oscMix: 0.72, cutoff: 4200, resonance: 0.8, filterEnvAmount: 1.2, ampAttack: 0.005, ampDecay: 1.4, ampSustain: 0.08, ampRelease: 1.1, mgFreq: 0, mgPitchDepth: 0, mgFilterDepth: 0, delayTime: 0.24, delayFeedback: 0.25, delayMix: 0.25 }), updatedAt: 0 },
  { id: 'factory-22', bankCode: '22', name: 'DARK SUB', category: 'BASS', params: withParams({ osc1Wave: 2, osc2Wave: 14, osc2Interval: -12, osc2Detune: 0, oscMix: 0.2, cutoff: 220, resonance: 4, filterEnvAmount: 2.5, filterAttack: 0.008, filterDecay: 0.28, filterSustain: 0.18, ampAttack: 0.005, ampDecay: 0.5, ampSustain: 0.62, ampRelease: 0.32, mgFreq: 0, mgPitchDepth: 0, mgFilterDepth: 0, delayTime: 0.01, delayFeedback: 0.08, delayMix: 0.04 }), updatedAt: 0 },
  { id: 'factory-23', bankCode: '23', name: 'DETUNED SAW', category: 'LEAD', params: withParams({ osc1Wave: 1, osc2Wave: 9, osc2Interval: 0, osc2Detune: 24, oscMix: 0.5, cutoff: 3100, resonance: 2.2, filterEnvAmount: 1.5, ampAttack: 0.04, ampDecay: 0.45, ampSustain: 0.72, ampRelease: 0.55, mgFreq: 5.2, mgPitchDepth: 4, mgFilterDepth: 90, delayTime: 0.32, delayFeedback: 0.4, delayMix: 0.3 }), updatedAt: 0 },
  { id: 'factory-24', bankCode: '24', name: 'VOCAL PAD', category: 'PAD', params: withParams({ osc1Wave: 9, osc2Wave: 11, osc2Interval: 7, osc2Detune: 5, oscMix: 0.44, cutoff: 1900, resonance: 5, filterEnvAmount: 2.4, filterAttack: 0.28, filterDecay: 1.1, filterSustain: 0.65, filterRelease: 0.9, ampAttack: 0.22, ampDecay: 0.8, ampSustain: 0.75, ampRelease: 1.6, mgFreq: 0.3, mgPitchDepth: 12, mgFilterDepth: 500, delayTime: 0.38, delayFeedback: 0.5, delayMix: 0.42 }), updatedAt: 0 },
  { id: 'factory-25', bankCode: '25', name: 'BRASS STAB', category: 'BRASS', params: withParams({ osc1Wave: 4, osc2Wave: 6, osc2Detune: 5, oscMix: 0.28, cutoff: 3500, resonance: 6, filterEnvAmount: 6, filterAttack: 0.005, filterDecay: 0.24, filterSustain: 0.1, ampAttack: 0.005, ampDecay: 0.28, ampSustain: 0.38, ampRelease: 0.25, mgFreq: 0, mgPitchDepth: 0, mgFilterDepth: 0, delayTime: 0.11, delayFeedback: 0.18, delayMix: 0.14 }), updatedAt: 0 },
  { id: 'factory-26', bankCode: '26', name: 'LOW REED', category: 'BASS', params: withParams({ osc1Wave: 5, osc2Wave: 2, osc2Interval: -12, osc2Detune: 2, oscMix: 0.62, noiseLevel: -36, cutoff: 750, resonance: 7.8, filterEnvAmount: 4.2, filterAttack: 0.008, filterDecay: 0.42, filterSustain: 0.25, ampAttack: 0.008, ampDecay: 0.45, ampSustain: 0.42, ampRelease: 0.35, mgFreq: 1.2, mgPitchDepth: 3, mgFilterDepth: 70, delayTime: 0.09, delayFeedback: 0.1, delayMix: 0.08 }), updatedAt: 0 },
  { id: 'engine-ad202', bankCode: 'A1', name: 'AD-202 MONO LEAD', category: 'LEAD', engineMode: 'AD202_MONO', params: withParams({ osc1Wave: 1, osc2Wave: 2, osc2Detune: 0, oscMix: 0.46, noiseLevel: -60, cutoff: 1450, resonance: 7.2, filterEnvAmount: 3.6, filterAttack: 0.01, filterDecay: 0.42, filterSustain: 0.34, filterRelease: 0.28, ampAttack: 0.005, ampDecay: 0.4, ampSustain: 0.64, ampRelease: 0.3, mgFreq: 5.4, mgDelay: 670, mgWaveform: 'sine', mgPitchDepth: 6, mgFilterDepth: 520, delayTime: 0.14, delayFeedback: 0.2, delayMix: 0.13 }), updatedAt: 0 },
  { id: 'engine-acid303', bankCode: 'A2', name: 'SUB ACID 303', category: 'BASS', engineMode: 'SUB_ACID_303', params: withParams({ osc1Wave: 1, osc2Wave: 2, osc2Interval: -12, osc2Detune: 0, oscMix: 0.22, noiseLevel: -60, cutoff: 420, resonance: 9.2, filterEnvAmount: 4.6, filterAttack: 0.005, filterDecay: 0.28, filterSustain: 0.18, filterRelease: 0.24, ampAttack: 0.005, ampDecay: 0.3, ampSustain: 0.28, ampRelease: 0.18, mgFreq: 0.1, mgPitchDepth: 0, mgFilterDepth: 0, delayMix: 0.04 }), updatedAt: 0 },
  { id: 'engine-teensy-morph', bankCode: 'T1', name: 'TEENSY MORPH', category: 'LEAD', engineMode: 'TEENSY_MORPH', params: withParams({ osc1Wave: 7, osc2Wave: 1, osc2Interval: 0, osc2Detune: 12, oscMix: 0.5, cutoff: 1800, resonance: 4.2, filterEnvAmount: 2.4, ampAttack: 0.02, ampDecay: 0.5, ampSustain: 0.72, ampRelease: 0.38, mgFreq: 3.8, mgDelay: 120, mgWaveform: 'triangle', mgPitchDepth: 10, mgFilterDepth: 240, delayTime: 0.2, delayFeedback: 0.32, delayMix: 0.25 }), updatedAt: 0 },
];

const makeSteps = (length: number, active: number[], notes: string[]): PatternStep[] =>
  Array.from({ length: 16 }, (_, index) => ({
    on: index < length && active.includes(index),
    note: notes[index] ?? 'C3',
    velocity: 96,
    accent: index % 4 === 0 && active.includes(index),
    slide: false,
    probability: 100,
  }));

export const FACTORY_PATTERNS: SavedPattern[] = [
  {
    id: 'pat_poly_acid',
    name: 'ACID POLY GROOVE',
    bpm: 124,
    swing: 12,
    updatedAt: 0,
    tracks: [
      { id: 'lead', name: 'SYNTH LEAD', kind: 'synth', length: 12, muted: false, stepIndex: 0, steps: makeSteps(12, [0, 2, 4, 5, 7, 9, 11], ['C4', 'C4', 'D#4', 'G4', 'A#4', 'G4', 'F4', 'D#4', 'C4', 'G4', 'A#4', 'C5']) },
      { id: 'acid', name: 'SUB ACID', kind: 'acid', length: 16, muted: false, stepIndex: 0, steps: makeSteps(16, [0, 2, 3, 5, 6, 8, 9, 11, 12, 14], ['C2', 'C2', 'C3', 'C2', 'D#2', 'C2', 'A#2', 'C2', 'C2', 'C3', 'D#3', 'C2', 'F2', 'G2', 'C2', 'D2']) },
      { id: 'kick', name: 'KICK / SNARE', kind: 'kick', length: 7, muted: false, stepIndex: 0, steps: makeSteps(7, [0, 3, 4], ['C1', 'C1', 'C1', 'D1', 'C1', 'C1', 'D1']) },
      { id: 'hat', name: 'HI-HAT / PERC', kind: 'hat', length: 13, muted: false, stepIndex: 0, steps: makeSteps(13, [0, 1, 3, 4, 6, 7, 9, 11, 12], ['F#4', 'F#4', 'F#4', 'A#4', 'F#4', 'F#4', 'F#4', 'A#4', 'F#4', 'F#4', 'F#4', 'A#4', 'F#4']) },
    ],
  },
  {
    id: 'pat_euclid',
    name: 'EUCLIDEAN AMBIENT',
    bpm: 98,
    swing: 4,
    updatedAt: 0,
    tracks: [
      { id: 'lead', name: 'SYNTH LEAD', kind: 'synth', length: 13, muted: false, stepIndex: 0, steps: makeSteps(13, [0, 3, 6, 8, 11], ['D4', 'D4', 'D4', 'F4', 'D4', 'D4', 'A4', 'D4', 'C5', 'D4', 'D4', 'E4', 'D4']) },
      { id: 'acid', name: 'SUB ACID', kind: 'acid', length: 11, muted: false, stepIndex: 0, steps: makeSteps(11, [0, 4, 7], ['D2', 'D2', 'D2', 'D2', 'A2', 'D2', 'D2', 'F2', 'D2', 'D2', 'D2']) },
      { id: 'kick', name: 'KICK / SNARE', kind: 'kick', length: 7, muted: false, stepIndex: 0, steps: makeSteps(7, [0, 3, 5], ['C1', 'C1', 'C1', 'D1', 'C1', 'C1', 'C1']) },
      { id: 'hat', name: 'HI-HAT / PERC', kind: 'hat', length: 5, muted: false, stepIndex: 0, steps: makeSteps(5, [0, 2, 4], ['F#4', 'F#4', 'A#4', 'F#4', 'F#4']) },
    ],
  },
];

export const DEFAULT_FX: FxState = {
  odEnabled: true, odDrive: 22, odMix: 30,
  chorusEnabled: true, chorusRate: 14, chorusMix: 45,
  reverbEnabled: true, reverbDecay: 24, reverbMix: 28,
};

export function normalizeMixerState(input: unknown, fallback: MixerState = DEFAULT_MIXER): MixerState {
  const source = typeof input === 'object' && input !== null && !Array.isArray(input)
    ? input as Partial<Record<MixerChannelId, Partial<MixerChannelSettings>>>
    : {};
  return Object.fromEntries(MIXER_CHANNEL_IDS.map((channelId) => {
    const raw = source[channelId] ?? {};
    const defaultChannel = fallback[channelId];
    const level = Number(raw.levelPct);
    return [channelId, {
      levelPct: Number.isFinite(level) ? Math.min(100, Math.max(0, level)) : defaultChannel.levelPct,
      muted: typeof raw.muted === 'boolean' ? raw.muted : defaultChannel.muted,
      route: raw.route === 'MASTER' ? 'MASTER' : raw.route === 'FX_BUS' ? 'FX_BUS' : defaultChannel.route,
    }];
  })) as MixerState;
}

export function makeInitialState(): StudioState {
  const patch = FACTORY_PATCHES[0];
  const pattern = FACTORY_PATTERNS[0];
  return {
    activePatch: { id: patch.id, bankCode: patch.bankCode, name: patch.name, params: { ...patch.params } },
    voiceMode: 'DW8000_POLY',
    userPatches: [],
    bpm: pattern.bpm,
    swing: pattern.swing,
    tracks: pattern.tracks.map((track) => ({ ...track, steps: track.steps.map((step) => ({ ...step })) })),
    activePatternId: pattern.id,
    activePatternName: pattern.name,
    userPatterns: [],
    arpMode: 'OFF',
    arpOctaves: 1,
    arpRate: '16n',
    arpQuantize: '1m',
    arpLatch: false,
    loopzSync: true,
    busMode: 'SYNTH_ONLY',
    trimGain: 85,
    masterVolume: 80,
    fx: { ...DEFAULT_FX },
    mixer: normalizeMixerState(DEFAULT_MIXER),
    loopzBars: 2,
    loopzBpm: 90,
    loopzClickEnabled: true,
    loopzLevel: 85,
    projectName: 'DW8000_HYBRID_SESSION',
    savedProjects: [],
    workspaceLayouts: {},
  };
}

export function makeProjectBundle(
  state: StudioState,
  projectName = state.projectName,
  loopzLayers: LoopzPortableLayer[] = [],
): ProjectBundle {
  return {
    format: 'stompflow-studios-420',
    version: '4.2.0',
    projectName: projectName.trim() || 'STOMPFLOW_SESSION',
    exportedAt: new Date().toISOString(),
    ecosystemTargets: {
      stompFlowFx: 'stomp-flow-fx.base44.app',
      guitarFxHub: 'guitar-fx-hub--ahester420heste.replit.app',
      stompLoopSync: 'stomp-loop-sync.base44.app',
    },
    synth: {
      engine: state.voiceMode,
      voiceMode: state.voiceMode,
      bankCode: state.activePatch.bankCode,
      patchName: state.activePatch.name,
      params: { ...state.activePatch.params },
      bendRange: 2,
    },
    arpeggiator: {
      mode: state.arpMode,
      octaves: state.arpOctaves,
      rate: state.arpRate,
      quantize: state.arpQuantize,
      latch: state.arpLatch,
      loopzSync: state.loopzSync,
    },
    sequencer: {
      bpm: state.bpm,
      ppqn: 24,
      swing: state.swing,
      patternId: state.activePatternId,
      tracks: state.tracks.map((track) => ({
        ...track,
        steps: track.steps.map((step) => ({ ...step })),
      })),
    },
    pedalboard: {
      busMode: state.busMode,
      trimGainScalingPct: state.trimGain,
      softLimiterDb: -0.5,
      masterVolPct: state.masterVolume,
      fxChain: { ...state.fx },
      mixer: normalizeMixerState(state.mixer),
    },
    loopzMetadata: {
      bars: state.loopzBars,
      bpm: state.loopzSync ? state.bpm : state.loopzBpm,
      playbackLevelPct: state.loopzLevel,
      clickEnabled: state.loopzClickEnabled,
      hasBuffer: loopzLayers.length > 0,
      state: loopzLayers.length > 0 ? 'READY' : 'STANDBY',
      layers: loopzLayers,
    },
    midiCcMap: {
      cc1: 'mgPitchDepth',
      cc71: 'resonance',
      cc72: 'ampRelease',
      cc73: 'ampAttack',
      cc74: 'cutoff',
      cc75: 'ampDecay',
      cc76: 'mgFilterDepth',
      cc79: 'ampSustain',
    },
    uiConfig: {
      theme: 'neon_noir',
      scanlines: true,
      highGlow: true,
      paneOrder: ['perf', 'synth', 'arp', 'seq', 'fx', 'bundle'],
      collapsedPanes: [],
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeTracks(rawTracks: unknown): SequencerTrack[] {
  if (!Array.isArray(rawTracks) || rawTracks.length !== 4) {
    throw new Error('A StompFlow project needs exactly four sequencer tracks.');
  }
  return rawTracks.map((rawTrack, trackIndex) => {
    if (!isRecord(rawTrack) || !Array.isArray(rawTrack.steps)) {
      throw new Error(`Track ${trackIndex + 1} is missing its step list.`);
    }
    const length = Math.min(16, Math.max(4, Number(rawTrack.length) || 16));
    const sourceSteps = rawTrack.steps;
    const steps: PatternStep[] = Array.from({ length: 16 }, (_, stepIndex) => {
      const rawStep = isRecord(sourceSteps[stepIndex]) ? sourceSteps[stepIndex] as Record<string, unknown> : {};
      return {
        on: Boolean(rawStep.on ?? rawStep.active),
        note: typeof rawStep.note === 'string' ? rawStep.note : 'C3',
        velocity: Math.min(127, Math.max(1, Number(rawStep.velocity) || 96)),
        accent: Boolean(rawStep.accent),
        slide: Boolean(rawStep.slide),
        probability: Math.min(100, Math.max(0, Number(rawStep.probability) || 100)),
      };
    });
    return {
      id: typeof rawTrack.id === 'string' ? rawTrack.id : `track-${trackIndex + 1}`,
      name: typeof rawTrack.name === 'string' ? rawTrack.name : `TRACK ${trackIndex + 1}`,
      kind: typeof rawTrack.kind === 'string' ? rawTrack.kind : 'synth',
      length,
      muted: Boolean(rawTrack.muted),
      stepIndex: 0,
      steps,
    };
  });
}

export function applyProjectBundle(current: StudioState, input: unknown): StudioState {
  if (!isRecord(input) || input.format !== 'stompflow-studios-420' || !isRecord(input.synth)) {
    throw new Error('This file is not a StompFlow Studios .420 project.');
  }
  const synth = input.synth;
  const params = isRecord(synth.params) ? synth.params : {};
  const rawVoiceMode = synth.voiceMode ?? synth.engine;
  const voiceMode: VoiceEngineMode = rawVoiceMode === 'AD202_MONO' || rawVoiceMode === 'SUB_ACID_303' || rawVoiceMode === 'TEENSY_MORPH'
    ? rawVoiceMode
    : 'DW8000_POLY';
  const sequencer = isRecord(input.sequencer) ? input.sequencer : {};
  const arpeggiator = isRecord(input.arpeggiator) ? input.arpeggiator : {};
  const pedalboard = isRecord(input.pedalboard) ? input.pedalboard : {};
  const loopzMetadata = isRecord(input.loopzMetadata) ? input.loopzMetadata : {};
  const fxChain = isRecord(pedalboard.fxChain) ? pedalboard.fxChain : {};
  const patternTracks = Array.isArray(sequencer.tracks) ? normalizeTracks(sequencer.tracks) : current.tracks;
  const boundedNumber = (value: unknown, fallback: number, min: number, max: number) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
  };
  return {
    ...current,
    projectName: typeof input.projectName === 'string' ? input.projectName.slice(0, 36) : current.projectName,
    activePatch: {
      id: `bundle-${String(synth.bankCode ?? 'U01')}`,
      bankCode: typeof synth.bankCode === 'string' ? synth.bankCode : 'U01',
      name: typeof synth.patchName === 'string' ? synth.patchName : 'BUNDLE PATCH',
      engineMode: voiceMode,
      params: normalizeSynthParams(params),
    },
    voiceMode,
    bpm: boundedNumber(sequencer.bpm, current.bpm, 40, 240),
    swing: boundedNumber(sequencer.swing, current.swing, 0, 75),
    tracks: patternTracks,
    activePatternId: typeof sequencer.patternId === 'string' ? sequencer.patternId : current.activePatternId,
    activePatternName: 'IMPORTED PROJECT',
    arpMode: typeof arpeggiator.mode === 'string' ? arpeggiator.mode : current.arpMode,
    arpOctaves: boundedNumber(arpeggiator.octaves, current.arpOctaves, 1, 4),
    arpRate: typeof arpeggiator.rate === 'string' ? arpeggiator.rate : current.arpRate,
    arpQuantize: typeof arpeggiator.quantize === 'string' ? arpeggiator.quantize : current.arpQuantize,
    arpLatch: Boolean(arpeggiator.latch),
    loopzSync: arpeggiator.loopzSync !== false,
    busMode: pedalboard.busMode === 'GUITAR_LINE' || pedalboard.busMode === 'HYBRID_MIX' ? pedalboard.busMode : 'SYNTH_ONLY',
    trimGain: boundedNumber(pedalboard.trimGainScalingPct, current.trimGain, 0, 120),
    masterVolume: boundedNumber(pedalboard.masterVolPct, current.masterVolume, 0, 100),
    fx: { ...current.fx, ...fxChain } as FxState,
    mixer: normalizeMixerState(pedalboard.mixer, current.mixer),
    loopzBars: boundedNumber(loopzMetadata.bars, current.loopzBars, 1, 16),
    loopzBpm: boundedNumber(loopzMetadata.bpm, current.loopzBpm, 40, 240),
    loopzClickEnabled: typeof loopzMetadata.clickEnabled === 'boolean' ? loopzMetadata.clickEnabled : current.loopzClickEnabled,
    loopzLevel: boundedNumber(loopzMetadata.playbackLevelPct, current.loopzLevel, 0, 100),
  };
}

export function parsePatchBackup(input: unknown): SavedPatch[] {
  if (!isRecord(input) || !Array.isArray(input.patches)) {
    throw new Error('This file is not a StompFlow patch backup.');
  }
  return input.patches.filter(isRecord).map((patch, index) => ({
    id: typeof patch.id === 'string' ? patch.id : `imported-${Date.now()}-${index}`,
    bankCode: typeof patch.bankCode === 'string' ? patch.bankCode : `U${String(index + 1).padStart(2, '0')}`,
    name: typeof patch.name === 'string' ? patch.name.slice(0, 36) : `IMPORTED PATCH ${index + 1}`,
    category: 'USER' as const,
    engineMode: patch.engineMode === 'AD202_MONO' || patch.engineMode === 'SUB_ACID_303' || patch.engineMode === 'TEENSY_MORPH' ? patch.engineMode : 'DW8000_POLY',
    params: normalizeSynthParams(patch.params),
    updatedAt: Date.now(),
  }));
}
