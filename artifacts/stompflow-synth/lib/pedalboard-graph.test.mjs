import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createLimiterCurve,
  createOverdriveCurve,
  createPedalboardGraph,
  createSynthVoice,
  PEDALBOARD_SIGNAL_ORDER,
  releaseSynthVoice,
  setSynthVoiceLfoWaveform,
  setSynthVoicePitchBend,
  setSynthVoiceParameter,
} from './pedalboard-graph.ts';
import { createAcid303Voice, releaseAcid303Voice, slideAcid303Voice } from './acid303-engine.ts';
import { triggerDrumVoice } from './drum-engine.ts';
import { DEFAULT_MIXER, FACTORY_PATCHES } from '../constants/studio.ts';

class FakeParam {
  value = 0;
  events = [];

  cancelScheduledValues(time) { this.events.push(['cancel', time]); }
  setValueAtTime(value, time) {
    this.value = value;
    this.events.push(['set', value, time]);
  }
  exponentialRampToValueAtTime(value, time) {
    this.value = value;
    this.events.push(['ramp', value, time]);
  }
  setTargetAtTime(value, time, duration) {
    this.value = value;
    this.events.push(['target', value, time, duration]);
  }
}

class FakeNode {
  constructor(name) {
    this.name = name;
    this.connections = [];
    this.incoming = [];
  }

  connect(destination) {
    this.connections.push(destination);
    destination.incoming?.push(this);
    return destination;
  }

  disconnect() {}
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeWaveShaper extends FakeNode {
  curve = null;
  oversample = 'none';
}

class FakeOscillator extends FakeNode {
  frequency = new FakeParam();
  type = 'sine';
  periodicWave = null;
  setPeriodicWave(wave) { this.periodicWave = wave; }
  start(time) { this.startTime = time; }
  stop() {}
}

class FakeBufferSource extends FakeNode {
  buffer = null;
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  start() {}
  stop() {}
}

class FakeDelay extends FakeNode {
  delayTime = new FakeParam();
}

class FakePanner extends FakeNode {
  pan = new FakeParam();
}

class FakeConvolver extends FakeNode {
  buffer = null;
}

class FakeFilter extends FakeNode {
  type = 'lowpass';
  frequency = new FakeParam();
  Q = new FakeParam();
}

class FakeContext {
  currentTime = 0;
  sampleRate = 1000;
  state = 'running';
  destination = new FakeNode('destination');
  nextNode = 0;

  makeNode(NodeType) {
    this.nextNode += 1;
    return new NodeType(`node-${this.nextNode}`);
  }

  resume() { return Promise.resolve(); }
  createGain() { return this.makeNode(FakeGain); }
  createOscillator() { return this.makeNode(FakeOscillator); }
  createWaveShaper() { return this.makeNode(FakeWaveShaper); }
  createDelay() { return this.makeNode(FakeDelay); }
  createStereoPanner() { return this.makeNode(FakePanner); }
  createConvolver() { return this.makeNode(FakeConvolver); }
  createBiquadFilter() { return this.makeNode(FakeFilter); }
  createBufferSource() { return this.makeNode(FakeBufferSource); }
  createPeriodicWave(real, imag, constraints) { return { real, imag, constraints }; }
  createBuffer(channels, length) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { getChannelData: (channel) => data[channel] };
  }
}

const fxDefaults = {
  odEnabled: true,
  odDrive: 22,
  odMix: 30,
  chorusEnabled: true,
  chorusRate: 14,
  chorusMix: 45,
  reverbEnabled: true,
  reverbDecay: 24,
  reverbMix: 28,
};

test('pedalboard connects trim, effects, master and limiter in the required signal order', () => {
  const graph = createPedalboardGraph(new FakeContext(), {
    fx: fxDefaults,
    busMode: 'SYNTH_ONLY',
    trimGain: 85,
    masterVolume: 80,
  });

  assert.deepEqual(PEDALBOARD_SIGNAL_ORDER, [
    'trim',
    'overdrive',
    'stereo chorus',
    'reverb',
    'master',
    'output limiter',
  ]);
  for (let index = 0; index < graph.stageOutputs.length - 1; index += 1) {
    assert.ok(
      graph.stageOutputs[index].connections.includes(graph.stageInputs[index + 1]),
      `stage ${PEDALBOARD_SIGNAL_ORDER[index]} connects to ${PEDALBOARD_SIGNAL_ORDER[index + 1]}`,
    );
  }
  assert.ok(graph.stageOutputs.at(-1).connections.includes(graph.context.destination));
  assert.equal(graph.micInput.gain.value, 0);
  graph.setMicrophoneMonitoring(true);
  assert.equal(graph.micInput.gain.value, 0);
  graph.configure({ fx: fxDefaults, busMode: 'HYBRID_MIX', trimGain: 85, masterVolume: 80 });
  graph.setMicrophoneMonitoring(true);
  assert.equal(graph.micInput.gain.value, 0.2);
  graph.setMicrophoneMonitoring(false);
  assert.equal(graph.micInput.gain.value, 0);
});

test('effect controls update trim, wet/dry levels, decay, and master output immediately', () => {
  const context = new FakeContext();
  const graph = createPedalboardGraph(context, {
    fx: {
      odEnabled: true,
      odDrive: 40,
      odMix: 75,
      chorusEnabled: false,
      chorusRate: 25,
      chorusMix: 20,
      reverbEnabled: true,
      reverbDecay: 60,
      reverbMix: 30,
    },
    busMode: 'HYBRID_MIX',
    trimGain: 50,
    masterVolume: 72,
  });
  const initialImpulse = graph.controls.reverbConvolver.buffer;

  assert.equal(graph.controls.trim.gain.value, 0.5);
  assert.equal(graph.controls.overdriveDry.gain.value, 0.25);
  assert.equal(graph.controls.overdriveWet.gain.value, 0.75);
  assert.equal(graph.controls.chorusDry.gain.value, 1);
  assert.equal(graph.controls.chorusWetLeft.gain.value, 0);
  assert.equal(graph.controls.reverbDry.gain.value, 0.7);
  assert.equal(graph.controls.reverbWet.gain.value, 0.3);
  assert.equal(graph.controls.master.gain.value, 0.72);

  graph.configure({
    fx: {
      odEnabled: false,
      odDrive: 90,
      odMix: 10,
      chorusEnabled: true,
      chorusRate: 75,
      chorusMix: 40,
      reverbEnabled: false,
      reverbDecay: 90,
      reverbMix: 90,
    },
    busMode: 'GUITAR_LINE',
    trimGain: 120,
    masterVolume: 35,
  });

  assert.equal(graph.controls.trim.gain.value, 1.2);
  assert.equal(graph.controls.overdriveDry.gain.value, 1);
  assert.equal(graph.controls.overdriveWet.gain.value, 0);
  assert.equal(graph.controls.chorusDry.gain.value, 0.6);
  assert.equal(graph.controls.chorusWetLeft.gain.value, 0.2);
  assert.equal(graph.controls.chorusWetRight.gain.value, 0.2);
  assert.equal(graph.controls.reverbDry.gain.value, 1);
  assert.equal(graph.controls.reverbWet.gain.value, 0);
  assert.equal(graph.controls.master.gain.value, 0.35);
  assert.notEqual(graph.controls.reverbConvolver.buffer, initialImpulse);
  assert.equal(graph.synthInput.gain.value, 0);
});

test('bus mode routes synth and live input while keeping monitoring opt-in', () => {
  const graph = createPedalboardGraph(new FakeContext(), {
    fx: fxDefaults,
    busMode: 'HYBRID_MIX',
    trimGain: 85,
    masterVolume: 80,
  });

  assert.equal(graph.synthInput.gain.value, 1);
  assert.equal(graph.micInput.gain.value, 0);
  graph.setMicrophoneMonitoring(true);
  assert.equal(graph.micInput.gain.value, 0.2);

  graph.configure({ fx: fxDefaults, busMode: 'SYNTH_ONLY', trimGain: 85, masterVolume: 80 });
  assert.equal(graph.synthInput.gain.value, 1);
  assert.equal(graph.micInput.gain.value, 0);
  graph.setMicrophoneMonitoring(true);
  assert.equal(graph.micInput.gain.value, 0);

  graph.configure({ fx: fxDefaults, busMode: 'GUITAR_LINE', trimGain: 85, masterVolume: 80 });
  assert.equal(graph.synthInput.gain.value, 0);
  assert.equal(graph.micInput.gain.value, 0.2);
  graph.setMicrophoneMonitoring(false);
  assert.equal(graph.micInput.gain.value, 0);
});

test('mixer channels set independent level and FX-bus or direct-master routing', () => {
  const mixer = {
    ...DEFAULT_MIXER,
    synth: { ...DEFAULT_MIXER.synth, levelPct: 40, route: 'MASTER' },
    acid303: { ...DEFAULT_MIXER.acid303, levelPct: 65, muted: true, route: 'FX_BUS' },
    kick: { ...DEFAULT_MIXER.kick, levelPct: 55, route: 'FX_BUS' },
  };
  const graph = createPedalboardGraph(new FakeContext(), {
    fx: fxDefaults,
    busMode: 'SYNTH_ONLY',
    trimGain: 85,
    masterVolume: 80,
    mixer,
  });

  assert.equal(graph.mixerControls.levels.synth.gain.value, 0.4);
  assert.equal(graph.mixerControls.fxSends.synth.gain.value, 0);
  assert.equal(graph.mixerControls.masterSends.synth.gain.value, 1);
  assert.equal(graph.mixerControls.levels.acid303.gain.value, 0);
  assert.equal(graph.mixerControls.fxSends.acid303.gain.value, 1);
  assert.equal(graph.mixerControls.masterSends.acid303.gain.value, 0);
  assert.equal(graph.mixerControls.levels.kick.gain.value, 0.55);
  assert.equal(graph.mixerControls.fxSends.kick.gain.value, 1);
  assert.equal(graph.mixerControls.masterSends.kick.gain.value, 0);
});

test('303 voice glides its separate mono oscillators and accents its resonant filter', () => {
  const context = new FakeContext();
  const destination = new FakeNode('303-channel');
  const voice = createAcid303Voice(context, destination, 36, 0.7, true);

  assert.equal(voice.oscillators.length, 2);
  assert.equal(voice.filter.Q.value, 14);
  assert.ok(voice.oscillators.every((oscillator) => oscillator.startTime === 0));
  slideAcid303Voice(voice, 43, false);
  assert.ok(voice.oscillators.every((oscillator) => oscillator.frequency.events.some(([type]) => type === 'target')));
  releaseAcid303Voice(voice, 0.015);
});

test('kick, snare, closed hat, and open hat render through independent destinations', () => {
  const context = new FakeContext();
  const kinds = ['kick', 'snare', 'closedHat', 'openHat'];
  const destinations = kinds.map((kind) => new FakeNode(`${kind}-channel`));

  kinds.forEach((kind, index) => {
    triggerDrumVoice(context, destinations[index], kind, 0.8);
  });

  assert.ok(destinations.every((destination) => destination.incoming.length > 0));
  assert.equal(context.nextNode > 0, true);
});

test('overdrive changes saturation and the output limiter stays below full scale', () => {
  const clean = createOverdriveCurve(0);
  const driven = createOverdriveCurve(90);
  const midpoint = Math.floor(clean.length * 0.75);
  assert.ok(driven[midpoint] > clean[midpoint]);

  const limiter = createLimiterCurve();
  assert.ok(Math.abs(limiter[0]) <= 0.945);
  assert.ok(Math.abs(limiter.at(-1)) <= 0.945);
  assert.equal(limiter[0], -limiter.at(-1));
});

test('factory voice menu contains distinct playable patches with audition controls', () => {
  assert.equal(FACTORY_PATCHES.length, 19);
  assert.deepEqual(
    FACTORY_PATCHES.filter((patch) => patch.engineMode).map((patch) => patch.engineMode),
    ['AD202_MONO', 'SUB_ACID_303', 'TEENSY_MORPH'],
  );
  const signatures = FACTORY_PATCHES.map(({ params }) => [
    params.osc1Wave, params.osc2Wave, params.osc2Interval, params.osc2Detune,
    params.oscMix, params.cutoff, params.ampAttack, params.ampDecay, params.ampSustain,
    params.delayTime, params.delayMix,
  ].join(':'));
  assert.equal(new Set(signatures).size, FACTORY_PATCHES.length);

  const context = new FakeContext();
  const destination = new FakeNode('output');
  const brass = createSynthVoice(context, destination, 60, FACTORY_PATCHES[0].params);
  const bell = createSynthVoice(context, destination, 60, FACTORY_PATCHES[1].params);
  const windPatch = FACTORY_PATCHES.find((patch) => patch.name === 'SPACE WIND');
  const wind = createSynthVoice(context, destination, 60, windPatch.params);
  const ad202Patch = FACTORY_PATCHES.find((patch) => patch.engineMode === 'AD202_MONO');
  const ad202 = createSynthVoice(context, destination, 60, ad202Patch.params);

  assert.equal(brass.oscillators.length, 2);
  assert.notDeepEqual(brass.oscillators[0].periodicWave.imag, bell.oscillators[0].periodicWave.imag);
  assert.equal(wind.noiseSources.length, 1);
  assert.equal(wind.modulators.length, 1);
  assert.ok(wind.delayFeedback);
  assert.equal(wind.delayFeedback.gain.value, windPatch.params.delayFeedback);
  assert.ok(wind.filter.frequency.events.some(([type]) => type === 'ramp'));
  assert.equal(ad202.modulators[0].type, 'sine');
  assert.equal(ad202.modulators[0].startTime, ad202Patch.params.mgDelay / 1000);
  setSynthVoiceLfoWaveform(ad202, 'square');
  assert.equal(ad202.modulators[0].type, 'square');
  assert.ok(wind.delayNodes.some((node) => node.connections.includes(destination)));
});

test('pitch bend moves both oscillators relative to their original tuned frequencies', () => {
  const context = new FakeContext();
  const patch = FACTORY_PATCHES[0];
  const voice = createSynthVoice(context, new FakeNode('output'), 69, patch.params);
  const original = [...voice.baseFrequencies];

  setSynthVoicePitchBend(voice, 12);
  assert.deepEqual(voice.oscillators.map((oscillator) => oscillator.frequency.value), original.map((frequency) => frequency * 2));

  setSynthVoicePitchBend(voice, -12);
  assert.deepEqual(voice.oscillators.map((oscillator) => oscillator.frequency.value), original.map((frequency) => frequency / 2));
});

test('assignable wheel parameters update held voices in the live audio graph', () => {
  const context = new FakeContext();
  const patch = FACTORY_PATCHES.find((voice) => voice.params.mgFreq > 0 && voice.params.mgPitchDepth > 0);
  assert.ok(patch);
  const voice = createSynthVoice(context, new FakeNode('output'), 60, patch.params);

  setSynthVoiceParameter(voice, 'cutoff', 2200);
  assert.equal(voice.baseCutoff, 2200);
  assert.equal(voice.filter.frequency.value, 2200);

  setSynthVoiceParameter(voice, 'resonance', 8);
  assert.equal(voice.filter.Q.value, 8);

  setSynthVoiceParameter(voice, 'mgPitchDepth', 80);
  assert.ok(voice.pitchModGains.every((gain, index) => gain.gain.value === voice.baseFrequencies[index] * 80 / 1200));
});

test('releasing a voice ramps from its scheduled envelope level instead of a stale AudioParam value', () => {
  const context = new FakeContext();
  const patch = FACTORY_PATCHES.find((voice) => voice.name === 'SPACE WIND');
  const voice = createSynthVoice(context, new FakeNode('output'), 60, patch.params);
  context.currentTime = 0.2;

  releaseSynthVoice(context, voice, patch.params.ampRelease);

  const releaseStart = voice.envelope.gain.events.findLast(([type]) => type === 'set');
  assert.ok(releaseStart);
  assert.ok(releaseStart[1] > 0.0001);
  assert.equal(voice.filter.frequency.events.at(-1)[0], 'ramp');
});
