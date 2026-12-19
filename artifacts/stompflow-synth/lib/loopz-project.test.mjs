import assert from 'node:assert/strict';
import test from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { applyProjectBundle, editPatternStep, makeInitialState, makeProjectBundle } from '../constants/studio.ts';
import {
  decodeBase64Bytes,
  decodeMonoPcmWav,
  encodeBytesBase64,
  encodeMonoPcmWav,
  createLoopzBundle,
  loopDurationSeconds,
  parseLoopzBundle,
  processLoopLayerSamples,
  renderLoopzMix,
  resampleMono,
  serializeLoopzBundle,
  validatePortableLayers,
} from './loopz-project.ts';
import { convertLoopzPresetArchive } from './loopz-preset.ts';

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

test('portable LOOPZ packs preserve real PCM audio and clock settings', () => {
  const samples = new Float32Array(64).fill(0.2);
  const metadata = {
    id: 'layer-1',
    name: 'Kick',
    durationMs: Math.round(samples.length / 22_050 * 1000),
    sampleRate: 22_050,
    offsetPct: 25,
    volumePct: 80,
    muted: false,
    filterHz: 20_000,
    distortionPct: 0,
    fadeInPct: 0,
    fadePct: 0,
    createdAt: 1,
    audioBase64: encodeBytesBase64(encodeMonoPcmWav(samples, 22_050)),
  };
  const bundle = createLoopzBundle({
    name: 'Studio Take',
    bpm: 118,
    bars: 2,
    clickEnabled: true,
    layers: [metadata],
  });
  const serialized = serializeLoopzBundle(bundle);
  const restored = parseLoopzBundle(JSON.parse(serialized));
  assert.equal(restored.name, 'Studio Take');
  assert.equal(restored.bpm, 118);
  assert.equal(restored.bars, 2);
  assert.equal(restored.clickEnabled, true);
  const restoredSamples = decodeMonoPcmWav(decodeBase64Bytes(restored.layers[0].audioBase64)).samples;
  assert.equal(restoredSamples.length, samples.length);
  assert.ok(restoredSamples.every((sample, index) => Math.abs(sample - samples[index]) <= 1 / 32_768));
  assert.throws(() => parseLoopzBundle({ ...bundle, version: 2 }), /not a supported/);
});

test('LOOPZ mix renderer applies layer levels, offsets, and mute state', () => {
  const source = new Float32Array(128).fill(0.2);
  const base = {
    durationMs: 6,
    sampleRate: 22_050,
    volumePct: 100,
    muted: false,
    filterHz: 20_000,
    distortionPct: 0,
    fadeInPct: 0,
    fadePct: 0,
    createdAt: 0,
    samples: source,
  };
  const mixed = renderLoopzMix([
    { ...base, id: 'a', name: 'A', offsetPct: 0 },
    { ...base, id: 'b', name: 'B', offsetPct: 0, volumePct: 50 },
    { ...base, id: 'c', name: 'Muted', offsetPct: 0, muted: true },
  ], 128 / 22_050);
  assert.equal(mixed.length, 128);
  assert.ok(mixed[80] > 0.25 && mixed[80] < 0.32);
});

test('loop duration uses four beats per bar and validates range', () => {
  assert.equal(loopDurationSeconds(120, 2), 4);
  assert.throws(() => loopDurationSeconds(20, 2), /40 and 240/);
});

test('sequencer edit modes toggle gates, accents, and slides independently', () => {
  const step = { on: false, note: 'C3', velocity: 90, accent: false, slide: false, probability: 75 };
  assert.deepEqual(editPatternStep(step, 'accent'), { ...step, on: true, accent: true });
  assert.deepEqual(editPatternStep(step, 'slide'), { ...step, on: true, slide: true });
  assert.deepEqual(editPatternStep({ ...step, on: true }, 'gate'), { ...step, on: false });
});

test('resampling pads silence when the exact requested loop length is longer', () => {
  const result = resampleMono(new Float32Array([0, 1, 0]), 3, 3, 5);
  assert.deepEqual([...result], [0, 1, 0, 0, 0]);
});

test('layer processing applies low-pass and bounded fade', () => {
  const input = new Float32Array(64).fill(1);
  const output = processLoopLayerSamples(input, 22_050, { filterHz: 80, distortionPct: 0, fadeInPct: 25, fadePct: 50 });
  assert.ok(output[40] > output[63]);
  assert.equal(output[0], 0);
  assert.ok(output[63] < 0.1);
});

test('portable project layers reject missing or excessive audio', () => {
  assert.throws(() => validatePortableLayers([{ id: 'x' }]), /missing its audio/);
  assert.throws(() => validatePortableLayers(Array.from({ length: 9 }, (_, index) => ({ id: String(index) }))), /up to 8/);
});

test('LOOPZ preset ZIP conversion downmixes stereo WAV and preserves the session controls', async () => {
  const frameCount = 2205;
  const stereo = new Uint8Array(44 + frameCount * 4);
  const view = new DataView(stereo.buffer);
  const ascii = (offset, value) => {
    for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
  };
  ascii(0, 'RIFF');
  view.setUint32(4, stereo.length - 8, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, 22_050, true);
  view.setUint32(28, 88_200, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  ascii(36, 'data');
  view.setUint32(40, stereo.length - 44, true);
  for (let frame = 0; frame < frameCount; frame += 1) {
    view.setInt16(44 + frame * 4, 8192, true);
    view.setInt16(46 + frame * 4, 8192, true);
  }
  const manifest = {
    format: 'stompflow-preset',
    version: 1,
    bpm: 120,
    bars: 1,
    metronomeOn: true,
    savedAt: '2026-12-12T00:04:18.350Z',
    tracks: [{
      name: 'Stereo Layer',
      volume: 0.5,
      muted: false,
      offset: 0.25,
      filter: 0.5,
      distortion: 0.2,
      fadeIn: 0.1,
      fadeOut: 0.25,
      trimStart: 0.5,
      trimEnd: 1,
      audioFile: 'track-1.wav',
    }],
  };
  const archive = zipSync({
    'preset.json': strToU8(JSON.stringify(manifest)),
    'track-1.wav': stereo,
  });

  const converted = await convertLoopzPresetArchive(archive);
  assert.equal(converted.bpm, 120);
  assert.equal(converted.bars, 1);
  assert.equal(converted.clickEnabled, true);
  assert.equal(converted.layers.length, 1);
  assert.equal(converted.layers[0].offsetPct, 25);
  assert.equal(converted.layers[0].volumePct, 50);
  assert.equal(converted.layers[0].fadeInPct, 10);
  assert.equal(converted.layers[0].fadePct, 25);
  const restored = converted.layers[0].samples;
  assert.equal(converted.layers[0].sampleRate, 22_050);
  assert.equal(restored.length, 44_100);
  assert.ok(restored[0] > 0.2);
  const portableLayers = converted.layers.map(({ samples, ...metadata }) => ({
    ...metadata,
    audioBase64: encodeBytesBase64(encodeMonoPcmWav(samples, metadata.sampleRate)),
  }));
  const source = makeInitialState();
  source.loopzSync = false;
  source.loopzBpm = converted.bpm;
  source.loopzBars = converted.bars;
  source.loopzClickEnabled = converted.clickEnabled;
  const bundle = makeProjectBundle(source, 'ZIP TO .420', portableLayers);
  const serialized = JSON.stringify(bundle);
  assert.ok(serialized.length < 40 * 1024 * 1024);
  assert.equal(bundle.loopzMetadata.layers.length, 1);
  assert.equal(bundle.loopzMetadata.layers[0].audioBase64, portableLayers[0].audioBase64);
  assert.equal(validatePortableLayers(bundle.loopzMetadata.layers).length, 1);
  const reopened = applyProjectBundle(makeInitialState(), JSON.parse(serialized));
  assert.equal(reopened.loopzBpm, 120);
  assert.equal(reopened.loopzClickEnabled, true);
});

test('.420 round trip preserves theme, named layouts, and wheel assignments', () => {
  const source = makeInitialState();
  source.bendRange = 12;
  source.wheelAssignments = { pitch: 'filter_cutoff', modulation: 'resonance' };
  source.workspaceLayouts = {
    synth: { order: ['performance', 'synthesis'], collapsed: ['arpeggiator'], sizes: { synthesis: 'tall' }, halfWidth: [] },
  };
  source.savedLayouts = [{
    id: 'layout-live',
    name: 'Live Jam',
    theme: 'aurora_slate',
    updatedAt: 10,
    workspaceLayouts: source.workspaceLayouts,
  }];
  const bundle = makeProjectBundle(source, 'Wheels and layout', [], 'aurora_slate');
  const reopened = applyProjectBundle(makeInitialState(), JSON.parse(JSON.stringify(bundle)));
  assert.equal(reopened.bendRange, 12);
  assert.deepEqual(reopened.wheelAssignments, source.wheelAssignments);
  assert.deepEqual(reopened.workspaceLayouts, source.workspaceLayouts);
  assert.deepEqual(reopened.savedLayouts, source.savedLayouts);
});
