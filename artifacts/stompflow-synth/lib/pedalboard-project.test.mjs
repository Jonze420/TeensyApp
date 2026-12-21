import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyProjectBundle,
  makeInitialState,
  makeProjectBundle,
} from '../constants/studio.ts';
import { encodeBytesBase64, encodeMonoPcmWav } from './loopz-project.ts';

test('.420 exports and restores live pedalboard values', () => {
  const source = makeInitialState();
  source.busMode = 'HYBRID_MIX';
  source.trimGain = 113;
  source.masterVolume = 37;
  source.mixer.acid303.levelPct = 43;
  source.mixer.acid303.route = 'MASTER';
  source.mixer.snare.muted = true;
  source.mixer.hats.route = 'FX_BUS';
  source.fx = {
    odEnabled: false,
    odDrive: 81,
    odMix: 63,
    chorusEnabled: true,
    chorusRate: 72,
    chorusMix: 19,
    reverbEnabled: false,
    reverbDecay: 54,
    reverbMix: 88,
  };

  const bundle = makeProjectBundle(source, 'DSP ROUNDTRIP');
  const restored = applyProjectBundle(makeInitialState(), bundle);

  assert.equal(restored.trimGain, 113);
  assert.equal(restored.masterVolume, 37);
  assert.equal(restored.busMode, 'HYBRID_MIX');
  assert.deepEqual(restored.fx, source.fx);
  assert.deepEqual(bundle.pedalboard.mixer, source.mixer);
  assert.deepEqual(restored.mixer, source.mixer);
});

test('.420 projects without mixer settings restore safe mixer defaults', () => {
  const bundle = makeProjectBundle(makeInitialState());
  delete bundle.pedalboard.mixer;
  const restored = applyProjectBundle(makeInitialState(), bundle);

  assert.deepEqual(restored.mixer, makeInitialState().mixer);
});

test('.420 exports LOOPZ timing, click, and embedded layer audio', () => {
  const source = makeInitialState();
  source.loopzSync = false;
  source.loopzBpm = 108;
  source.loopzBars = 4;
  source.loopzClickEnabled = false;
  const wav = encodeMonoPcmWav(new Float32Array(66), 22_050);
  const layers = [{
    id: 'layer-fixture',
    name: 'LOOP 01',
    durationMs: 3,
    sampleRate: 22_050,
    offsetPct: 22,
    volumePct: 80,
    muted: false,
    filterHz: 12_000,
    distortionPct: 15,
    fadeInPct: 0,
    fadePct: 4,
    createdAt: 1,
    audioBase64: encodeBytesBase64(wav),
  }];
  const bundle = makeProjectBundle(source, 'LOOPZ ROUNDTRIP', layers);
  const restored = applyProjectBundle(makeInitialState(), bundle);

  assert.equal(bundle.loopzMetadata.hasBuffer, true);
  assert.equal(bundle.loopzMetadata.bpm, 108);
  assert.equal(bundle.loopzMetadata.clickEnabled, false);
  assert.equal(bundle.loopzMetadata.layers[0].audioBase64, layers[0].audioBase64);
  assert.equal(restored.loopzBpm, 108);
  assert.equal(restored.loopzBars, 4);
  assert.equal(restored.loopzClickEnabled, false);
});
