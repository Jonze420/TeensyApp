import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodeBase64Bytes,
  decodeMonoPcmWav,
  encodeBytesBase64,
  encodeMonoPcmWav,
  loopDurationSeconds,
  processLoopLayerSamples,
  resampleMono,
  validatePortableLayers,
} from './loopz-project.ts';

test('LOOPZ WAV round trip keeps sample rate and signed PCM samples', () => {
  const source = new Float32Array([-1, -0.5, 0, 0.5, 1]);
  const encoded = encodeMonoPcmWav(source, 22_050);
  const restored = decodeMonoPcmWav(encoded);
  assert.equal(restored.sampleRate, 22_050);
  assert.equal(restored.samples.length, source.length);
  assert.ok(Math.abs(restored.samples[1] - source[1]) < 0.0001);
});

test('base64 conversion round trips bytes without browser-specific globals', () => {
  const bytes = new Uint8Array([0, 1, 127, 128, 254, 255]);
  assert.deepEqual(decodeBase64Bytes(encodeBytesBase64(bytes)), bytes);
});

test('loop duration uses four beats per bar and validates range', () => {
  assert.equal(loopDurationSeconds(120, 2), 4);
  assert.throws(() => loopDurationSeconds(20, 2), /40 and 240/);
});

test('resampling pads silence when the exact requested loop length is longer', () => {
  const result = resampleMono(new Float32Array([0, 1, 0]), 3, 3, 5);
  assert.deepEqual([...result], [0, 1, 0, 0, 0]);
});

test('layer processing applies low-pass and bounded fade', () => {
  const input = new Float32Array(64).fill(1);
  const output = processLoopLayerSamples(input, 22_050, { filterHz: 80, distortionPct: 0, fadePct: 50 });
  assert.ok(output[40] > output[63]);
  assert.ok(output[63] < 0.1);
});

test('portable project layers reject missing or excessive audio', () => {
  assert.throws(() => validatePortableLayers([{ id: 'x' }]), /missing its audio/);
  assert.throws(() => validatePortableLayers(Array.from({ length: 9 }, (_, index) => ({ id: String(index) }))), /up to 8/);
});
