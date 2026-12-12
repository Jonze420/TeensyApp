import { strFromU8, Unzip, UnzipInflate, UnzipPassThrough } from 'fflate';
import type { LoopzPortableLayer } from '../constants/studio';

const MAX_ARCHIVE_BYTES = 40 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 40 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 1024 * 1024;
const MAX_ARCHIVE_ENTRIES = 32;
const LOOPZ_MAX_LAYERS = 8;
const LOOPZ_SAMPLE_RATE = 22_050;

type PresetTrack = {
  name?: unknown;
  volume?: unknown;
  muted?: unknown;
  offset?: unknown;
  filter?: unknown;
  distortion?: unknown;
  fadeIn?: unknown;
  fadeOut?: unknown;
  trimStart?: unknown;
  trimEnd?: unknown;
  audioFile?: unknown;
};

type PresetManifest = {
  format?: unknown;
  version?: unknown;
  bpm?: unknown;
  bars?: unknown;
  metronomeOn?: unknown;
  savedAt?: unknown;
  tracks?: unknown;
};

export type ConvertedLoopzLayer = Omit<LoopzPortableLayer, 'audioBase64'> & { samples: Float32Array };

export type ConvertedLoopzPreset = {
  bpm: number;
  bars: number;
  clickEnabled: boolean;
  layers: ConvertedLoopzLayer[];
};

export async function convertLoopzPresetArchive(bytes: Uint8Array): Promise<ConvertedLoopzPreset> {
  if (bytes.length < 22 || bytes.length > MAX_ARCHIVE_BYTES) {
    throw new Error('Choose a LOOPZ preset ZIP between 22 bytes and 40 MB.');
  }
  const entries = await readPresetEntries(bytes);
  const manifestBytes = entries.get('preset.json');
  if (!manifestBytes) throw new Error('This ZIP does not contain a preset.json LOOPZ save.');
  let manifest: PresetManifest;
  try {
    manifest = JSON.parse(strFromU8(manifestBytes)) as PresetManifest;
  } catch {
    throw new Error('The LOOPZ preset metadata is not valid JSON.');
  }
  if (manifest.format !== 'stompflow-preset' || manifest.version !== 1 || !Array.isArray(manifest.tracks)) {
    throw new Error('This LOOPZ preset format is not supported. Expected StompFlow preset version 1.');
  }
  if (manifest.tracks.length < 1 || manifest.tracks.length > LOOPZ_MAX_LAYERS) {
    throw new Error(`This LOOPZ save has ${manifest.tracks.length} layers; the project supports up to ${LOOPZ_MAX_LAYERS}.`);
  }
  const bpm = requiredNumber(manifest.bpm, 40, 240, 'tempo');
  const bars = requiredNumber(manifest.bars, 1, 16, 'bar count');
  if (!Number.isInteger(bars)) throw new Error('The LOOPZ preset bar count must be a whole number.');
  const duration = (60 / bpm) * 4 * bars;
  const createdAt = typeof manifest.savedAt === 'string' && Number.isFinite(Date.parse(manifest.savedAt))
    ? Date.parse(manifest.savedAt)
    : Date.now();
  const layers: ConvertedLoopzLayer[] = [];

  for (let index = 0; index < manifest.tracks.length; index += 1) {
    const track = asPresetTrack(manifest.tracks[index], index);
    const audioName = safeAudioName(track.audioFile, index);
    const audioBytes = entries.get(audioName);
    if (!audioBytes) throw new Error(`The LOOPZ preset is missing ${audioName}.`);
    const decoded = decodePresetWav(audioBytes);
    const trimStart = optionalFraction(track.trimStart, 0);
    const trimEnd = optionalFraction(track.trimEnd, 1);
    if (trimEnd <= trimStart) throw new Error(`Layer ${index + 1} has an empty trim range.`);
    const startFrame = Math.floor(decoded.samples.length * trimStart);
    const endFrame = Math.max(startFrame + 1, Math.floor(decoded.samples.length * trimEnd));
    const trimmed = decoded.samples.slice(startFrame, Math.min(decoded.samples.length, endFrame));
    const samples = resamplePresetAudio(trimmed, decoded.sampleRate, LOOPZ_SAMPLE_RATE, Math.round(duration * LOOPZ_SAMPLE_RATE));
    const volume = optionalFraction(track.volume, 1);
    const offset = optionalFraction(track.offset, 0);
    const filter = optionalFraction(track.filter, 1);
    const distortion = optionalFraction(track.distortion, 0);
    const fadeIn = optionalFraction(track.fadeIn, 0);
    const fadeOut = optionalFraction(track.fadeOut, 0);
    layers.push({
      id: `loopz-preset-layer-${index + 1}`,
      name: typeof track.name === 'string' && track.name.trim() ? track.name.trim().slice(0, 48) : `LOOP ${String(index + 1).padStart(2, '0')}`,
      durationMs: Math.round(duration * 1000),
      sampleRate: LOOPZ_SAMPLE_RATE,
      offsetPct: Math.round(offset * 100),
      volumePct: Math.round(volume * 100),
      muted: track.muted === true,
      filterHz: Math.round(80 * Math.pow(250, filter)),
      distortionPct: Math.round(distortion * 100),
      fadeInPct: Math.round(fadeIn * 100),
      fadePct: Math.round(fadeOut * 100),
      createdAt,
      samples,
    });
  }

  return {
    bpm,
    bars,
    clickEnabled: manifest.metronomeOn === true,
    layers,
  };
}

async function readPresetEntries(bytes: Uint8Array): Promise<Map<string, Uint8Array>> {
  return await new Promise((resolve, reject) => {
    const files = new Map<string, Uint8Array>();
    let totalBytes = 0;
    let entryCount = 0;
    let pendingFiles = 0;
    let inputFinished = false;
    let failure: Error | null = null;
    const fail = (error: Error) => {
      if (failure) return;
      failure = error;
      reject(error);
    };
    const finishIfReady = () => {
      if (!failure && inputFinished && pendingFiles === 0) resolve(files);
    };
    const unzip = new Unzip((file) => {
      entryCount += 1;
      if (entryCount > MAX_ARCHIVE_ENTRIES) {
        fail(new Error('The LOOPZ preset ZIP contains too many files.'));
        return;
      }
      const name = file.name.split(/[\\/]/).pop()?.toLowerCase() ?? '';
      if (name !== 'preset.json' && !/^track-\d+\.wav$/.test(name)) return;
      if (file.compression !== 0 && file.compression !== 8) {
        fail(new Error('This LOOPZ preset uses a ZIP compression method that is not supported.'));
        return;
      }
      const entryLimit = name === 'preset.json' ? MAX_MANIFEST_BYTES : MAX_EXPANDED_BYTES;
      if ((file.originalSize ?? 0) > entryLimit || files.has(name)) {
        fail(new Error('The LOOPZ preset contains a duplicate or oversized file.'));
        return;
      }
      pendingFiles += 1;
      const chunks: Uint8Array[] = [];
      let fileBytes = 0;
      file.ondata = (error, chunk, final) => {
        if (failure) return;
        if (error) {
          pendingFiles -= 1;
          fail(new Error(`Could not unpack ${name} from the LOOPZ preset.`));
          return;
        }
        fileBytes += chunk.length;
        totalBytes += chunk.length;
        const entryLimit = name === 'preset.json' ? MAX_MANIFEST_BYTES : MAX_EXPANDED_BYTES;
        if (fileBytes > entryLimit || totalBytes > MAX_EXPANDED_BYTES) {
          pendingFiles -= 1;
          fail(new Error('The uncompressed LOOPZ preset exceeds the 40 MB safety limit.'));
          return;
        }
        chunks.push(chunk);
        if (!final) return;
        const combined = new Uint8Array(fileBytes);
        let cursor = 0;
        for (const chunkPart of chunks) {
          combined.set(chunkPart, cursor);
          cursor += chunkPart.length;
        }
        files.set(name, combined);
        pendingFiles -= 1;
        finishIfReady();
      };
      try {
        file.start();
      } catch {
        pendingFiles -= 1;
        fail(new Error(`Could not read ${name} from the LOOPZ preset.`));
      }
    });
    unzip.register(UnzipPassThrough);
    unzip.register(UnzipInflate);
    try {
      for (let offset = 0; offset < bytes.length; offset += 16_384) {
        if (failure) return;
        unzip.push(bytes.subarray(offset, Math.min(bytes.length, offset + 16_384)), offset + 16_384 >= bytes.length);
      }
      inputFinished = true;
      finishIfReady();
    } catch {
      fail(new Error('This file is not a supported LOOPZ preset ZIP.'));
    }
  });
}

function asPresetTrack(value: unknown, index: number): PresetTrack {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`LOOPZ layer ${index + 1} has invalid metadata.`);
  }
  return value as PresetTrack;
}

function safeAudioName(value: unknown, index: number): string {
  const candidate = typeof value === 'string' ? value : `track-${index + 1}.wav`;
  const basename = candidate.split(/[\\/]/).pop()?.toLowerCase() ?? '';
  if (!/^track-\d+\.wav$/.test(basename)) throw new Error(`LOOPZ layer ${index + 1} refers to an unsupported audio filename.`);
  return basename;
}

function requiredNumber(value: unknown, min: number, max: number, label: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) throw new Error(`The LOOPZ preset ${label} is out of range.`);
  return parsed;
}

function optionalFraction(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : fallback;
}

function decodePresetWav(bytes: Uint8Array): { samples: Float32Array; sampleRate: number } {
  if (bytes.length < 44) throw new Error('A LOOPZ preset layer WAV is incomplete.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (readAscii(view, 0, 4) !== 'RIFF' || readAscii(view, 8, 4) !== 'WAVE') {
    throw new Error('A LOOPZ preset layer is not a WAV file.');
  }
  let offset = 12;
  let format = 0;
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataLength = 0;
  while (offset + 8 <= bytes.length) {
    const name = readAscii(view, offset, 4);
    const length = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + length > bytes.length) throw new Error('A LOOPZ preset layer WAV contains an incomplete chunk.');
    if (name === 'fmt ') {
      if (length < 16) throw new Error('A LOOPZ preset layer WAV has an invalid format chunk.');
      format = view.getUint16(start, true);
      channels = view.getUint16(start + 2, true);
      sampleRate = view.getUint32(start + 4, true);
      bitsPerSample = view.getUint16(start + 14, true);
    } else if (name === 'data') {
      dataOffset = start;
      dataLength = length;
    }
    offset = start + length + (length % 2);
  }
  if (format !== 1 || (channels !== 1 && channels !== 2) || bitsPerSample !== 16
    || sampleRate < 8_000 || sampleRate > 48_000 || dataOffset < 0 || dataLength === 0
    || dataLength % (channels * 2) !== 0) {
    throw new Error('LOOPZ preset layers must use mono or stereo 16-bit PCM WAV at 8–48 kHz.');
  }
  const bytesPerFrame = channels * 2;
  const samples = new Float32Array(dataLength / bytesPerFrame);
  for (let frame = 0; frame < samples.length; frame += 1) {
    let sum = 0;
    for (let channel = 0; channel < channels; channel += 1) {
      sum += view.getInt16(dataOffset + frame * bytesPerFrame + channel * 2, true) / 32_768;
    }
    samples[frame] = sum / channels;
  }
  return { samples, sampleRate };
}

function resamplePresetAudio(input: Float32Array, sourceRate: number, targetRate: number, targetLength: number): Float32Array {
  if (!Number.isInteger(targetLength) || targetLength < 1) throw new Error('The LOOPZ preset loop duration is invalid.');
  const output = new Float32Array(targetLength);
  if (!input.length) return output;
  const ratio = sourceRate / targetRate;
  for (let index = 0; index < output.length; index += 1) {
    const position = index * ratio;
    if (position >= input.length) continue;
    const start = Math.min(input.length - 1, Math.floor(position));
    const end = Math.min(input.length - 1, start + 1);
    const mix = position - start;
    output[index] = input[start] * (1 - mix) + input[end] * mix;
  }
  return output;
}

function readAscii(view: DataView, offset: number, length: number): string {
  let value = '';
  for (let index = 0; index < length; index += 1) value += String.fromCharCode(view.getUint8(offset + index));
  return value;
}
