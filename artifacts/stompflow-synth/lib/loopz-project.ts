import type { LoopzLayerMetadata, LoopzPortableLayer } from '@/constants/studio';

export const LOOPZ_SAMPLE_RATE = 22_050;
export const LOOPZ_MAX_LAYERS = 8;
export const LOOPZ_MAX_PROJECT_BYTES = 40 * 1024 * 1024;
export const LOOPZ_FILE_FORMAT = 'stompflow-loopz';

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

export type LoopzBundle = {
  format: typeof LOOPZ_FILE_FORMAT;
  version: 1;
  name: string;
  bpm: number;
  bars: number;
  clickEnabled: boolean;
  exportedAt: string;
  layers: LoopzPortableLayer[];
};

export function createLoopzBundle(input: {
  name: string;
  bpm: number;
  bars: number;
  clickEnabled: boolean;
  layers: unknown;
}): LoopzBundle {
  loopDurationSeconds(input.bpm, input.bars);
  if (typeof input.name !== 'string' || !input.name.trim()) throw new Error('Name this LOOPZ audio pack before exporting.');
  const layers = validatePortableLayers(input.layers);
  return {
    format: LOOPZ_FILE_FORMAT,
    version: 1,
    name: input.name.trim().slice(0, 36),
    bpm: input.bpm,
    bars: input.bars,
    clickEnabled: Boolean(input.clickEnabled),
    exportedAt: new Date().toISOString(),
    layers,
  };
}

export function parseLoopzBundle(input: unknown): LoopzBundle {
  if (!isRecord(input) || input.format !== LOOPZ_FILE_FORMAT || input.version !== 1) {
    throw new Error('This is not a supported StompFlow LOOPZ audio pack.');
  }
  const name = requireText(input.name, 'pack name', 36);
  const bpm = bounded(input.bpm, 40, 240, 'tempo');
  const bars = bounded(input.bars, 1, 16, 'bar count');
  loopDurationSeconds(bpm, bars);
  if (typeof input.clickEnabled !== 'boolean') throw new Error('The LOOPZ click setting is invalid.');
  const exportedAt = typeof input.exportedAt === 'string' ? input.exportedAt : new Date(0).toISOString();
  const layers = validatePortableLayers(input.layers);
  const totalAudioBytes = layers.reduce((sum, layer) => sum + decodeBase64Bytes(layer.audioBase64).byteLength, 0);
  if (totalAudioBytes > LOOPZ_MAX_PROJECT_BYTES - 4096) {
    throw new Error('This LOOPZ pack exceeds the supported audio size.');
  }
  return { format: LOOPZ_FILE_FORMAT, version: 1, name, bpm, bars, clickEnabled: input.clickEnabled, exportedAt, layers };
}

export function serializeLoopzBundle(bundle: LoopzBundle): string {
  const serialized = JSON.stringify(bundle, null, 2);
  if (serialized.length > LOOPZ_MAX_PROJECT_BYTES) {
    throw new Error('This LOOPZ pack exceeds the 40 MB file limit. Remove layers or shorten the loop before exporting.');
  }
  return serialized;
}

export type LoopzMixLayer = LoopzLayerMetadata & { samples: Float32Array };

export function renderLoopzMix(
  layers: LoopzMixLayer[],
  durationSeconds: number,
  masterLevelPct = 100,
  sampleRate = LOOPZ_SAMPLE_RATE,
): Float32Array {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0 || durationSeconds > 96) {
    throw new Error('The LOOPZ mix duration must be between 0 and 96 seconds.');
  }
  if (!Number.isInteger(sampleRate) || sampleRate < 8_000 || sampleRate > 48_000) {
    throw new Error('The LOOPZ mix sample rate must be between 8 kHz and 48 kHz.');
  }
  if (layers.length > LOOPZ_MAX_LAYERS) throw new Error(`A LOOPZ mix can contain up to ${LOOPZ_MAX_LAYERS} layers.`);
  const frames = Math.max(1, Math.round(durationSeconds * sampleRate));
  const mixed = new Float32Array(frames);
  const masterGain = Math.max(0, Math.min(100, masterLevelPct)) / 100;
  for (const layer of layers) {
    if (layer.muted || !layer.samples.length || layer.volumePct <= 0) continue;
    const source = resampleMono(layer.samples, layer.sampleRate, sampleRate, frames);
    const processed = processLoopLayerSamples(source, sampleRate, layer);
    const gain = Math.max(0, Math.min(100, layer.volumePct)) / 100 * masterGain;
    const offset = Math.round(frames * Math.max(0, Math.min(100, layer.offsetPct)) / 100) % frames;
    for (let index = 0; index < frames; index += 1) {
      const destination = (index + offset) % frames;
      mixed[destination] += processed[index] * gain;
    }
  }
  for (let index = 0; index < mixed.length; index += 1) {
    const sample = mixed[index];
    mixed[index] = Math.abs(sample) > 0.96 ? Math.tanh(sample) / Math.tanh(0.96) * 0.96 : sample;
  }
  return mixed;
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

function writeAscii(view: DataView, offset: number, value: string) {
  for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
}

function readAscii(view: DataView, offset: number, length: number) {
  let value = '';
  for (let index = 0; index < length; index += 1) value += String.fromCharCode(view.getUint8(offset + index));
  return value;
}

