import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createLimiterCurve,
  createOverdriveCurve,
  createPedalboardGraph,
  createSynthVoice,
  PEDALBOARD_SIGNAL_ORDER,
  releaseSynthVoice,
  setSynthVoicePerformanceControls,
} from './pedalboard-graph.ts';
import { FACTORY_PATCHES } from '../constants/studio.ts';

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
  }

  connect(destination) {
    this.connections.push(destination);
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
  start() {}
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
  assert.equal(FACTORY_PATCHES.length, 16);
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

  assert.equal(brass.oscillators.length, 2);
  assert.notDeepEqual(brass.oscillators[0].periodicWave.imag, bell.oscillators[0].periodicWave.imag);
  assert.equal(wind.noiseSources.length, 1);
  assert.equal(wind.modulators.length, 1);
  assert.ok(wind.delayFeedback);
  assert.equal(wind.delayFeedback.gain.value, windPatch.params.delayFeedback);
  assert.ok(wind.filter.frequency.events.some(([type]) => type === 'ramp'));
  assert.ok(wind.delayNodes.some((node) => node.connections.includes(destination)));
});

test('output analyser reports measured waveform and peak levels', () => {
  const context = new FakeContext();
  let analyser;
  context.createAnalyser = (options) => {
    analyser = new FakeNode('analyser');
    analyser.fftSize = options.fftSize;
    analyser.getFloatTimeDomainData = (samples) => samples.fill(0.25);
    return analyser;
  };
  const graph = createPedalboardGraph(context, {
    fx: fxDefaults,
    busMode: 'SYNTH_ONLY',
    trimGain: 85,
    masterVolume: 80,
  });
  assert.ok(graph.controls.limiter.connections.includes(analyser));
  assert.ok(analyser.connections.includes(context.destination));
  const frame = graph.readOutputMeter();
  assert.equal(frame.peak, 0.25);
  assert.equal(frame.rms, 0.25);
  assert.equal(frame.samples.length, 96);
});

test('performance wheels bend assigned voices and modulate the selected synth target', () => {
  const context = new FakeContext();
  const voice = createSynthVoice(context, new FakeNode('output'), 60, FACTORY_PATCHES[0].params);
  setSynthVoicePerformanceControls(context, voice, {
    pitchValue: 1,
    modulationValue: 1,
    bendRange: 12,
    assignments: { pitch: 'osc2_tune', modulation: 'delay_mix' },
  });
  assert.equal(voice.oscillators[0].frequency.value, voice.oscillatorBaseFrequencies[0]);
  assert.ok(voice.oscillators[1].frequency.value > voice.oscillatorBaseFrequencies[1] * 1.9);
  assert.equal(voice.delayWetGain.gain.value, 1);
  assert.equal(voice.delayDryGain.gain.value, 0);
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
