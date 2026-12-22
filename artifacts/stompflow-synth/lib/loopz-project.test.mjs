import assert from 'node:assert/strict';
import test from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { applyProjectBundle, makeInitialState, makeProjectBundle } from '../constants/studio.ts';
import {
  createStompFlow420Project,
  decodeBase64Bytes,
  decodeMonoPcmWav,
  convertStompFlow420Project,
  encodeBytesBase64,
  encodeMonoPcmWav,
  loopDurationSeconds,
  processLoopLayerSamples,
  resampleMono,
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

test('linked StompFlow .420 conversion imports embedded LOOPZ audio and keeps its session settings', () => {
  const wav = encodeMonoPcmWav(new Float32Array(22_050).fill(0.25), 22_050);
  const source = {
    format: 'stompflow.420',
    formatVersion: 2,
    exportedAt: '2026-12-22T12:00:00.000Z',
    data: {
      settings: { tempo: 100 },
      stompflowSynth: { session: { title: 'Source LOOPZ session' } },
      loopz: {
        format: 'stompflow-loopz',
        version: 1,
        preset: {
          format: 'stompflow-preset',
          version: 1,
          bpm: 90,
          bars: 2,
          loopSeconds: 5.333,
          tracks: [{ name: 'Imported layer', volume: 0.4, muted: true, audioFile: 'track-1.wav' }],
        },
        audioFiles: { 'track-1.wav': encodeBytesBase64(wav) },
      },
    },
  };

  const converted = convertStompFlow420Project(source);
  const versionOne = convertStompFlow420Project({ ...source, formatVersion: 1 });
  const layer = converted.layers[0];
  const restoredAudio = decodeMonoPcmWav(decodeBase64Bytes(layer.audioBase64));

  assert.equal(converted.projectTitle, 'Source LOOPZ session');
  assert.equal(converted.bpm, 90);
  assert.equal(converted.bars, 2);
  assert.equal(converted.layers.length, 1);
  assert.equal(versionOne.layers.length, 1);
  assert.equal(layer.name, 'Imported layer');
  assert.equal(layer.volumePct, 40);
  assert.equal(layer.muted, true);
  assert.equal(layer.sampleRate, 22_050);
  assert.equal(restoredAudio.samples.length, 22_050);
  assert.ok(Math.abs(restoredAudio.samples[100] - 0.25) < 0.001);
});

test('shared StompFlow v2 export keeps LOOPZ settings, layer controls, and WAV audio', () => {
  const wav = encodeMonoPcmWav(new Float32Array(22_050).fill(-0.25), 22_050);
  const layer = {
    id: 'layer-round-trip',
    name: 'Bass loop',
    durationMs: 1000,
    sampleRate: 22_050,
    offsetPct: 36,
    volumePct: 72,
    muted: true,
    filterHz: 400,
    distortionPct: 24,
    fadeInPct: 12,
    fadePct: 28,
    createdAt: 1_766_394_000_000,
    audioBase64: encodeBytesBase64(wav),
  };
  const serialized = createStompFlow420Project({
    projectTitle: 'LOOPZ round trip',
    bpm: 120,
    bars: 1,
    clickEnabled: false,
    layers: [layer],
    exportedAt: '2026-12-22T12:00:00.000Z',
  });
  const parsed = JSON.parse(serialized);
  const converted = convertStompFlow420Project(parsed);
  const restored = converted.layers[0];

  assert.equal(parsed.format, 'stompflow.420');
  assert.equal(parsed.formatVersion, 2);
  const exportedTrack = parsed.data.loopz.preset.tracks[0];
  assert.equal(converted.projectTitle, 'LOOPZ round trip');
  assert.equal(converted.bpm, 120);
  assert.equal(converted.bars, 1);
  assert.equal(converted.clickEnabled, false);
  assert.equal(restored.name, layer.name);
  assert.equal(restored.volumePct, layer.volumePct);
  assert.equal(restored.muted, layer.muted);
  assert.equal(exportedTrack.offset, layer.offsetPct / 100);
  assert.ok(Math.abs(exportedTrack.filter - Math.log(layer.filterHz / 80) / Math.log(250)) < 0.000001);
  assert.equal(exportedTrack.distortion, layer.distortionPct / 100);
  assert.equal(exportedTrack.fadeIn, layer.fadeInPct / 100);
  assert.equal(exportedTrack.fadeOut, layer.fadePct / 100);
  assert.deepEqual(decodeMonoPcmWav(decodeBase64Bytes(restored.audioBase64)).samples, decodeMonoPcmWav(wav).samples);
});

test('shared StompFlow v2 export rejects empty audio projects and out-of-range tempo', () => {
  const options = { projectTitle: 'Empty', bpm: 120, bars: 2, clickEnabled: true, layers: [] };
  assert.throws(() => createStompFlow420Project(options), /at least one LOOPZ layer/);
  const layer = {
    id: 'layer',
    name: 'Loop',
    durationMs: 1000,
    sampleRate: 22_050,
    offsetPct: 0,
    volumePct: 100,
    muted: false,
    filterHz: 20_000,
    distortionPct: 0,
    fadePct: 0,
    createdAt: 0,
    audioBase64: encodeBytesBase64(encodeMonoPcmWav(new Float32Array(22_050), 22_050)),
  };
  const lowTempoFile = createStompFlow420Project({ ...options, bpm: 40, layers: [layer] });
  assert.equal(JSON.parse(lowTempoFile).data.loopz.preset.bpm, 40);
  assert.throws(() => createStompFlow420Project({ ...options, bpm: 241, layers: [layer] }), /tempo must be between 40 and 240/);
});

test('linked StompFlow .420 conversion rejects unsupported versions, malformed tracks, and over-capacity sessions', () => {
  const source = {
    format: 'stompflow.420',
    formatVersion: 2,
    exportedAt: '2026-12-22T12:00:00.000Z',
    data: {
      settings: { tempo: 100 },
      loopz: {
        format: 'stompflow-loopz',
        version: 1,
        preset: {
          format: 'stompflow-preset',
          version: 1,
          bpm: 90,
          bars: 2,
          tracks: [{ name: 'Missing audio', audioFile: 'track-1.wav' }],
        },
        audioFiles: {},
      },
    },
  };
  assert.throws(() => convertStompFlow420Project({ ...source, formatVersion: 3 }), /versions are 1 and 2/);
  assert.throws(() => convertStompFlow420Project(source), /missing track-1\.wav/);
  assert.throws(() => convertStompFlow420Project({
    ...source,
    data: {
      ...source.data,
      loopz: {
        ...source.data.loopz,
        preset: {
          ...source.data.loopz.preset,
          tracks: Array.from({ length: 9 }, (_, index) => ({ name: `Layer ${index + 1}`, audioFile: `track-${index + 1}.wav` })),
        },
      },
    },
  }), /Synth supports up to 8/);
});
