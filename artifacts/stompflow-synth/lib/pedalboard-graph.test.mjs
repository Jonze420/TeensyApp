import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createLimiterCurve,
  createOverdriveCurve,
  createPedalboardGraph,
  PEDALBOARD_SIGNAL_ORDER,
} from './pedalboard-graph.ts';

class FakeParam {
  value = 0;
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
