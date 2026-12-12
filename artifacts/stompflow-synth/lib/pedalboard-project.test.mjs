import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyProjectBundle,
  makeInitialState,
  makeProjectBundle,
} from '../constants/studio.ts';

test('.420 exports and restores live pedalboard values', () => {
  const source = makeInitialState();
  source.busMode = 'HYBRID_MIX';
  source.trimGain = 113;
  source.masterVolume = 37;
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
});
