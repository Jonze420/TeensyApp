import type { LoopzLayerMetadata, LoopzPortableLayer } from '@/constants/studio';

export const LOOPZ_SAMPLE_RATE = 22_050;
export const LOOPZ_MAX_LAYERS = 8;
export const LOOPZ_MAX_PROJECT_BYTES = 40 * 1024 * 1024;

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function loopDurationSeconds(bpm: number, bars: number): number {
  if (!Number.isFinite(bpm) || bpm < 40 || bpm > 240) throw new Error('Tempo must be between 40 and 240 BPM.');
  if (!Number.isFinite(bars) || bars < 1 || bars > 16) throw new Error('Loop length must be between 1 and 16 bars.');
  return (60 / bpm) * 4 * bars;
}

export function encodeBytesBase64(bytes: Uint8Array): string {
  let result = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index];
    const hasB = index + 1 < bytes.length;
    const hasC = index + 2 < bytes.length;
    const b = hasB ? bytes[index + 1] : 0;
    const c = hasC ? bytes[index + 2] : 0;
    result += BASE64[a >> 2];
    result += BASE64[((a & 3) << 4) | (b >> 4)];
    result += hasB ? BASE64[((b & 15) << 2) | (c >> 6)] : '=';
    result += hasC ? BASE64[c & 63] : '=';
  }
  return result;
}

export function decodeBase64Bytes(value: string): Uint8Array {
  const compact = value.replace(/\s/g, '');
  if (compact.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(compact)) {
    throw new Error('The .420 layer audio is not valid base64 data.');
  }
  const outputLength = compact.length / 4 * 3 - (compact.endsWith('==') ? 2 : compact.endsWith('=') ? 1 : 0);
  const output = new Uint8Array(outputLength);
  let write = 0;
  for (let index = 0; index < compact.length; index += 4) {
    const a = BASE64.indexOf(compact[index]);
    const b = BASE64.indexOf(compact[index + 1]);
    const c = compact[index + 2] === '=' ? 0 : BASE64.indexOf(compact[index + 2]);
    const d = compact[index + 3] === '=' ? 0 : BASE64.indexOf(compact[index + 3]);
    if (a < 0 || b < 0 || c < 0 || d < 0) throw new Error('The .420 layer audio is not valid base64 data.');
    const block = (a << 18) | (b << 12) | (c << 6) | d;
    if (write < output.length) output[write++] = (block >> 16) & 255;
    if (write < output.length) output[write++] = (block >> 8) & 255;
    if (write < output.length) output[write++] = block & 255;
  }
  return output;
}

export function encodeMonoPcmWav(samples: Float32Array, sampleRate: number): Uint8Array {
  if (!Number.isInteger(sampleRate) || sampleRate < 8_000 || sampleRate > 48_000) {
    throw new Error('Audio sample rate must be between 8 kHz and 48 kHz.');
  }
  if (samples.length === 0 || samples.length * 2 > 0xffffffff - 36) {
    throw new Error('This audio layer is empty or too long to save as WAV.');
  }
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, bytes.length - 8, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, bytes.length - 44, true);
  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, Number.isFinite(samples[index]) ? samples[index] : 0));
    view.setInt16(44 + index * 2, sample < 0 ? Math.round(sample * 32768) : Math.round(sample * 32767), true);
  }
  return bytes;
}

export function decodeMonoPcmWav(bytes: Uint8Array): { samples: Float32Array; sampleRate: number } {
  if (bytes.length < 44) throw new Error('A LOOPZ layer WAV is incomplete.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (readAscii(view, 0, 4) !== 'RIFF' || readAscii(view, 8, 4) !== 'WAVE') {
    throw new Error('A LOOPZ layer is not a WAV file.');
  }
  let offset = 12;
  let format = 0;
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataLength = 0;
  while (offset + 8 <= bytes.length) {
    const chunkName = readAscii(view, offset, 4);
    const chunkLength = view.getUint32(offset + 4, true);
    const chunkStart = offset + 8;
    if (chunkStart + chunkLength > bytes.length) throw new Error('A LOOPZ layer WAV contains an incomplete chunk.');
    if (chunkName === 'fmt ') {
      if (chunkLength < 16) throw new Error('A LOOPZ layer WAV has an invalid format header.');
      format = view.getUint16(chunkStart, true);
      channels = view.getUint16(chunkStart + 2, true);
      sampleRate = view.getUint32(chunkStart + 4, true);
      bitsPerSample = view.getUint16(chunkStart + 14, true);
    } else if (chunkName === 'data') {
      dataOffset = chunkStart;
      dataLength = chunkLength;
      break;
    }
    offset = chunkStart + chunkLength + (chunkLength & 1);
  }
  if (format !== 1 || (channels !== 1 && channels !== 2) || bitsPerSample !== 16 || sampleRate < 8_000 || sampleRate > 48_000 || dataOffset < 0 || dataLength % (channels * 2) !== 0) {
    throw new Error('LOOPZ supports mono or stereo 16-bit PCM WAV layers at 8–48 kHz.');
  }
  const bytesPerFrame = channels * 2;
  const samples = new Float32Array(dataLength / bytesPerFrame);
  for (let frame = 0; frame < samples.length; frame += 1) {
    let sum = 0;
    for (let channel = 0; channel < channels; channel += 1) {
      sum += view.getInt16(dataOffset + frame * bytesPerFrame + channel * 2, true) / 32768;
    }
    samples[frame] = sum / channels;
  }
  return { samples, sampleRate };
}

export function resampleMono(input: Float32Array, sourceRate: number, targetRate: number, targetFrames?: number): Float32Array {
  if (!input.length || sourceRate <= 0 || targetRate <= 0) return new Float32Array(targetFrames ?? 0);
  const frames = targetFrames ?? Math.max(1, Math.round(input.length * targetRate / sourceRate));
  const output = new Float32Array(frames);
  const ratio = sourceRate / targetRate;
  for (let index = 0; index < frames; index += 1) {
    const position = index * ratio;
    if (position >= input.length) continue;
    const start = Math.min(input.length - 1, Math.floor(position));
    const end = Math.min(input.length - 1, start + 1);
    const mix = position - start;
    output[index] = input[start] * (1 - mix) + input[end] * mix;
  }
  return output;
}

export function processLoopLayerSamples(
  input: Float32Array,
  sampleRate: number,
  settings: Pick<LoopzLayerMetadata, 'filterHz' | 'distortionPct' | 'fadeInPct' | 'fadePct'>,
): Float32Array {
  const output = new Float32Array(input.length);
  const cutoff = Math.max(80, Math.min(sampleRate * 0.48, settings.filterHz));
  const alpha = 1 - Math.exp((-2 * Math.PI * cutoff) / sampleRate);
  const distortion = Math.max(0, Math.min(100, settings.distortionPct)) / 100;
  const drive = 1 + distortion * 18;
  const normalization = Math.tanh(drive);
  const fadeInFrames = Math.floor(input.length * Math.max(0, Math.min(100, settings.fadeInPct)) / 100);
  const fadeStart = Math.floor(input.length * (1 - Math.max(0, Math.min(100, settings.fadePct)) / 100));
  let filtered = 0;
  for (let index = 0; index < input.length; index += 1) {
    filtered += alpha * (input[index] - filtered);
    let sample = distortion > 0 ? Math.tanh(filtered * drive) / normalization : filtered;
    if (fadeInFrames > 0 && index < fadeInFrames) sample *= index / fadeInFrames;
    if (settings.fadePct > 0 && index >= fadeStart) {
      const fadeLength = Math.max(1, input.length - fadeStart);
      sample *= Math.max(0, 1 - (index - fadeStart) / fadeLength);
    }
    output[index] = sample;
  }
  return output;
}

export function validatePortableLayers(value: unknown): LoopzPortableLayer[] {
  if (!Array.isArray(value)) throw new Error('This .420 file has an invalid LOOPZ layer list.');
  if (value.length > LOOPZ_MAX_LAYERS) throw new Error(`A LOOPZ project can contain up to ${LOOPZ_MAX_LAYERS} layers.`);
  return value.map((candidate, index) => {
    if (!isRecord(candidate) || typeof candidate.audioBase64 !== 'string') {
      throw new Error(`LOOPZ layer ${index + 1} is missing its audio data.`);
    }
    const id = requireText(candidate.id, `layer ${index + 1} id`, 80);
    const name = requireText(candidate.name, `layer ${index + 1} name`, 48);
    const durationMs = bounded(candidate.durationMs, 1, 96_000, `layer ${index + 1} duration`);
    const sampleRate = bounded(candidate.sampleRate, 8_000, 48_000, `layer ${index + 1} sample rate`);
    const audioBase64 = candidate.audioBase64;
    if (audioBase64.length > LOOPZ_MAX_PROJECT_BYTES * 4 / 3) throw new Error('The .420 LOOPZ audio is larger than the 40 MB project limit.');
    const decoded = decodeMonoPcmWav(decodeBase64Bytes(audioBase64));
    if (decoded.sampleRate !== sampleRate) throw new Error(`LOOPZ layer ${index + 1} audio does not match its sample-rate metadata.`);
    if (Math.abs(decoded.samples.length / sampleRate * 1000 - durationMs) > 2) {
      throw new Error(`LOOPZ layer ${index + 1} audio does not match its duration metadata.`);
    }
    return {
      id,
      name,
      durationMs,
      sampleRate,
      offsetPct: bounded(candidate.offsetPct, 0, 100, `layer ${index + 1} offset`),
      volumePct: bounded(candidate.volumePct, 0, 100, `layer ${index + 1} volume`),
      muted: typeof candidate.muted === 'boolean' ? candidate.muted : false,
      filterHz: bounded(candidate.filterHz, 80, 20_000, `layer ${index + 1} filter`),
      distortionPct: bounded(candidate.distortionPct, 0, 100, `layer ${index + 1} distortion`),
      fadeInPct: typeof candidate.fadeInPct === 'undefined' ? 0 : bounded(candidate.fadeInPct, 0, 100, `layer ${index + 1} fade-in`),
      fadePct: bounded(candidate.fadePct, 0, 100, `layer ${index + 1} fade`),
      createdAt: bounded(candidate.createdAt, 0, Number.MAX_SAFE_INTEGER, `layer ${index + 1} timestamp`),
      audioBase64,
    };
  });
}

export const STOMPFLOW_420_IMPORT_MAX_BYTES = 10 * 1024 * 1024;
export const STOMPFLOW_420_EXPORT_MAX_BYTES = 10 * 1024 * 1024;
const SOURCE_MAX_LOOPZ_TRACKS = 24;
const SOURCE_MAX_TRACK_AUDIO_BYTES = 10 * 1024 * 1024;
const SOURCE_MAX_TOTAL_AUDIO_BYTES = 50 * 1024 * 1024;
const MIN_SOURCE_BPM = 60;
const MAX_SOURCE_BPM = 200;

export type StompFlow420LoopzExportOptions = {
  projectTitle: string;
  bpm: number;
  bars: number;
  clickEnabled: boolean;
  layers: LoopzPortableLayer[];
  exportedAt?: string;
};

export type ConvertedStompFlow420Project = {
  projectTitle: string;
  bpm: number;
  bars: number;
  clickEnabled?: boolean;
  layers: LoopzPortableLayer[];
};

/**
 * Creates the shared StompFlow v2 envelope with only LOOPZ session data.
 * Synth's native stompflow-studios-420 export remains a separate format.
 */
export function createStompFlow420Project(options: StompFlow420LoopzExportOptions): string {
  const projectTitle = requireText(options.projectTitle, 'project title', 120);
  const bpm = boundedNumber(options.bpm, 40, 240, 'tempo');
  const bars = boundedNumber(options.bars, 1, 16, 'bar count');
  if (!Number.isInteger(bars)) throw new Error('The LOOPZ preset bar count must be a whole number.');
  if (typeof options.clickEnabled !== 'boolean') throw new Error('The LOOPZ click setting is invalid.');
  const exportedAt = options.exportedAt ?? new Date().toISOString();
  if (!Number.isFinite(Date.parse(exportedAt))) throw new Error('The StompFlow .420 export date is invalid.');

  const layers = validatePortableLayers(options.layers);
  if (layers.length === 0) throw new Error('Add at least one LOOPZ layer before exporting a shared .420 file.');

  const audioFiles: Record<string, string> = {};
  let totalAudioBytes = 0;
  const durationSeconds = (60 / bpm) * 4 * bars;
  const tracks = layers.map((layer, index) => {
    const audioName = `track-${index + 1}.wav`;
    const audioBytes = decodeBase64Bytes(layer.audioBase64);
    if (audioBytes.byteLength > SOURCE_MAX_TRACK_AUDIO_BYTES) {
      throw new Error(`${audioName} exceeds the 10 MB shared .420 layer limit.`);
    }
    totalAudioBytes += audioBytes.byteLength;
    if (totalAudioBytes > SOURCE_MAX_TOTAL_AUDIO_BYTES) {
      throw new Error('The LOOPZ audio exceeds the 50 MB shared .420 total limit.');
    }
    audioFiles[audioName] = layer.audioBase64;

    return {
      index,
      name: layer.name,
      volume: layer.volumePct / 100,
      muted: layer.muted,
      offset: layer.offsetPct / 100,
      filter: Math.log(layer.filterHz / 80) / Math.log(250),
      distortion: layer.distortionPct / 100,
      fadeIn: layer.fadeInPct / 100,
      fadeOut: layer.fadePct / 100,
      trimStart: 0,
      trimEnd: 1,
      duration: layer.durationMs / 1000,
      audioFile: audioName,
    };
  });

  const serialized = JSON.stringify({
    format: 'stompflow.420',
    formatVersion: 2,
    exportedAt,
    data: {
      settings: { tempo: bpm },
      stompflowSynth: { session: { title: projectTitle } },
      loopz: {
        format: 'stompflow-loopz',
        version: 1,
        preset: {
          app: 'StompFlow Synth · LOOPZ',
          format: 'stompflow-preset',
          version: 1,
          savedAt: exportedAt,
          bpm,
          bars,
          metronomeOn: options.clickEnabled,
          loopSeconds: durationSeconds,
          tracks,
        },
        audioFiles,
      },
    },
  }, null, 2);

  if (new TextEncoder().encode(serialized).byteLength > STOMPFLOW_420_EXPORT_MAX_BYTES) {
    throw new Error('This shared .420 file exceeds the 10 MB limit. Export a Synth .420 or LOOPZ preset ZIP for larger sessions.');
  }
  return serialized;
}

/**
 * Converts the linked StompFlow Android project's stompflow.420 envelope
 * into this app's portable LOOPZ layer model. Synth-only project data is
 * deliberately not applied because it uses a different schema.
 */
export function convertStompFlow420Project(input: unknown): ConvertedStompFlow420Project {
  const root = asRecord(input, 'The StompFlow .420 project is invalid.');
  if (root.format !== 'stompflow.420') {
    throw new Error('This file is not a StompFlow .420 project.');
  }
  if (!Number.isInteger(root.formatVersion) || Number(root.formatVersion) < 1 || Number(root.formatVersion) > 2) {
    throw new Error('This StompFlow .420 version is not supported. Supported versions are 1 and 2.');
  }
  if (typeof root.exportedAt !== 'string' || !Number.isFinite(Date.parse(root.exportedAt))) {
    throw new Error('The StompFlow .420 export date is missing or invalid.');
  }

  const data = asRecord(root.data, 'The StompFlow .420 project data is missing.');
  const settings = asRecord(data.settings, 'The StompFlow .420 settings are missing.');
  const projectTempo = boundedNumber(settings.tempo, MIN_SOURCE_BPM, MAX_SOURCE_BPM, 'project tempo');
  const loopz = asRecord(data.loopz, 'This StompFlow .420 project has no embedded LOOPZ audio.');
  if (loopz.format !== 'stompflow-loopz' || loopz.version !== 1) {
    throw new Error('This StompFlow .420 LOOPZ extension is not supported.');
  }

  const preset = asRecord(loopz.preset, 'The embedded LOOPZ preset is missing.');
  if (preset.format !== 'stompflow-preset' || preset.version !== 1) {
    throw new Error('The embedded StompFlow LOOPZ preset version is not supported.');
  }
  const tracks = preset.tracks;
  if (!Array.isArray(tracks) || tracks.length === 0 || tracks.length > SOURCE_MAX_LOOPZ_TRACKS) {
    throw new Error(`The embedded StompFlow LOOPZ project must contain 1–${SOURCE_MAX_LOOPZ_TRACKS} tracks.`);
  }
  if (tracks.length > LOOPZ_MAX_LAYERS) {
    throw new Error(`This StompFlow project has ${tracks.length} LOOPZ tracks; Synth supports up to ${LOOPZ_MAX_LAYERS}.`);
  }

  const audioFiles = asRecord(loopz.audioFiles, 'The embedded LOOPZ audio files are missing.');
  const audioByName = new Map<string, string>();
  let encodedAudioBytes = 0;
  for (const [fileName, encoded] of Object.entries(audioFiles)) {
    const normalizedName = fileName.toLowerCase();
    if (!/^track-\d+\.wav$/.test(normalizedName)) {
      throw new Error('The embedded LOOPZ audio contains an unsupported filename.');
    }
    if (audioByName.has(normalizedName)) {
      throw new Error(`The embedded LOOPZ audio contains duplicate file ${normalizedName}.`);
    }
    if (typeof encoded !== 'string') {
      throw new Error(`Embedded LOOPZ audio ${normalizedName} is invalid.`);
    }
    encodedAudioBytes += encoded.length;
    if (encodedAudioBytes > Math.ceil(SOURCE_MAX_TOTAL_AUDIO_BYTES * 4 / 3)) {
      throw new Error('The embedded LOOPZ audio exceeds the 50 MB total limit.');
    }
    audioByName.set(normalizedName, encoded);
  }

  const bpm = optionalBpm(preset.bpm, projectTempo);
  const bars = resolveBars(preset.bars, preset.loopSeconds, bpm);
  const exportedAt = Date.parse(root.exportedAt);
  let decodedAudioBytes = 0;

  const layers = tracks.map((value, index): LoopzPortableLayer => {
    const track = asRecord(value, `LOOPZ track ${index + 1} metadata is invalid.`);
    const rawAudioFile = typeof track.audioFile === 'string' ? track.audioFile : `track-${index + 1}.wav`;
    const audioFile = rawAudioFile.split(/[\\/]/).pop()?.toLowerCase() ?? '';
    if (!/^track-\d+\.wav$/.test(audioFile)) {
      throw new Error(`LOOPZ track ${index + 1} references an invalid audio filename.`);
    }
    const encoded = audioByName.get(audioFile);
    if (!encoded) throw new Error(`The StompFlow .420 project is missing ${audioFile}.`);

    const wavBytes = decodeBase64Bytes(encoded);
    if (wavBytes.byteLength === 0 || wavBytes.byteLength > SOURCE_MAX_TRACK_AUDIO_BYTES) {
      throw new Error(`${audioFile} is empty or exceeds the 10 MB per-track limit.`);
    }
    decodedAudioBytes += wavBytes.byteLength;
    if (decodedAudioBytes > SOURCE_MAX_TOTAL_AUDIO_BYTES) {
      throw new Error('The embedded LOOPZ audio exceeds the 50 MB total limit.');
    }

    const decoded = decodeMonoPcmWav(wavBytes);
    const samples = resampleMono(decoded.samples, decoded.sampleRate, LOOPZ_SAMPLE_RATE);
    const durationMs = Math.round(samples.length / LOOPZ_SAMPLE_RATE * 1000);
    if (durationMs < 1 || durationMs > 96_000) {
      throw new Error(`LOOPZ track ${index + 1} must be no longer than 96 seconds.`);
    }
    const name = typeof track.name === 'string' && track.name.trim()
      ? track.name.trim().slice(0, 48)
      : `LOOP ${String(index + 1).padStart(2, '0')}`;
    const volume = track.volume === undefined ? 1 : boundedNumber(track.volume, 0, 1, `track ${index + 1} volume`);
    const muted = track.muted === undefined ? false : track.muted;
    if (typeof muted !== 'boolean') throw new Error(`LOOPZ track ${index + 1} mute setting is invalid.`);
    return {
      id: `stompflow-420-layer-${index + 1}`,
      name,
      durationMs,
      sampleRate: LOOPZ_SAMPLE_RATE,
      offsetPct: 0,
      volumePct: Math.round(volume * 100),
      muted,
      filterHz: 20_000,
      distortionPct: 0,
      fadeInPct: 0,
      fadePct: 0,
      createdAt: exportedAt,
      audioBase64: encodeBytesBase64(encodeMonoPcmWav(samples, LOOPZ_SAMPLE_RATE)),
    };
  });

  const clickEnabled = typeof preset.metronomeOn === 'boolean'
    ? preset.metronomeOn
    : typeof preset.clickEnabled === 'boolean'
      ? preset.clickEnabled
      : undefined;
  const sourceExtension = data.stompflowSynth;
  const session = isRecord(sourceExtension) && isRecord(sourceExtension.session)
    ? sourceExtension.session
    : null;
  const projectTitle = typeof session?.title === 'string' && session.title.trim()
    ? session.title.trim().slice(0, 120)
    : 'StompFlow LOOPZ project';

  return { projectTitle, bpm, bars, clickEnabled, layers };
}

function resolveBars(value: unknown, loopSeconds: unknown, bpm: number): number {
  if (Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 16) return Number(value);
  const seconds = Number(loopSeconds);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.max(1, Math.min(16, Math.round(seconds * bpm / 240)));
  }
  return 2;
}

function optionalBpm(value: unknown, fallback: number): number {
  const parsed = Number(value);
  if (Number.isFinite(parsed) && parsed >= MIN_SOURCE_BPM && parsed <= MAX_SOURCE_BPM) return parsed;
  return fallback;
}

function bounded(value: unknown, min: number, max: number, label: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) throw new Error(`LOOPZ ${label} is out of range.`);
  return parsed;
}

function requireText(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maxLength) {
    throw new Error(`LOOPZ ${label} is invalid.`);
  }
  return value.trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asRecord(value: unknown, message: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(message);
  return value;
}

function boundedNumber(value: unknown, min: number, max: number, label: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new Error(`LOOPZ ${label} must be between ${min} and ${max}.`);
  }
  return parsed;
}

function writeAscii(view: DataView, offset: number, value: string) {
  for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
}

function readAscii(view: DataView, offset: number, length: number) {
  let value = '';
  for (let index = 0; index < length; index += 1) value += String.fromCharCode(view.getUint8(offset + index));
  return value;
}

