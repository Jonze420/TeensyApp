import type { SynthParams } from '@/constants/studio';

export const BLE_MIDI_SERVICE_UUID = '03b80e5a-ede8-4b33-a751-6ce34ec4c700';
export const BLE_MIDI_CHARACTERISTIC_UUID = '7772e5db-3868-4112-a1a9-f2669d106bf3';

export const MIDI_CC_MAP = {
  1: { key: 'mgPitchDepth', min: 0, max: 100 },
  71: { key: 'resonance', min: 0, max: 15 },
  72: { key: 'ampRelease', min: 0.01, max: 4 },
  73: { key: 'ampAttack', min: 0.005, max: 3 },
  74: { key: 'cutoff', min: 40, max: 12000 },
  75: { key: 'ampDecay', min: 0.01, max: 4 },
  76: { key: 'mgFilterDepth', min: 0, max: 2000 },
  79: { key: 'ampSustain', min: 0, max: 1 },
} satisfies Record<number, { key: keyof SynthParams; min: number; max: number }>;

export type MappedSynthParam = keyof SynthParams;

export function parameterToControllerValue(controller: number, value: number): number | null {
  const mapping = MIDI_CC_MAP[controller as keyof typeof MIDI_CC_MAP];
  if (!mapping || !Number.isFinite(value)) return null;
  const normalized = Math.min(1, Math.max(0, (value - mapping.min) / (mapping.max - mapping.min)));
  return Math.round(normalized * 127);
}

export function controllerToParameterValue(controller: number, value: number): { key: MappedSynthParam; value: number } | null {
  const mapping = MIDI_CC_MAP[controller as keyof typeof MIDI_CC_MAP];
  if (!mapping || !Number.isFinite(value)) return null;
  const normalized = Math.min(127, Math.max(0, Math.round(value))) / 127;
  return {
    key: mapping.key,
    value: mapping.min + normalized * (mapping.max - mapping.min),
  };
}

export function encodeBleMidiPacket(message: number[], timestampMs = Date.now()): number[] {
  if (message.length === 0) throw new RangeError('A MIDI message must contain a status byte.');
  const status = message[0];
  if (!Number.isInteger(status) || status < 0x80 || status > 0xff) {
    throw new RangeError('A MIDI message must begin with a valid status byte.');
  }
  if (message.some((byte) => !Number.isInteger(byte) || byte < 0 || byte > 0xff)) {
    throw new RangeError('MIDI data must contain byte values.');
  }
  const timestamp = Math.trunc(timestampMs) & 0x1fff;
  return [
    0x80 | ((timestamp >> 7) & 0x3f),
    0x80 | (timestamp & 0x7f),
    ...message,
  ];
}

function midiMessageDataLength(status: number): number | null {
  if (status >= 0x80 && status <= 0xef) {
    const family = status & 0xf0;
    return family === 0xc0 || family === 0xd0 ? 1 : 2;
  }
  if (status >= 0xf8) return 0;
  switch (status) {
    case 0xf1:
    case 0xf3:
      return 1;
    case 0xf2:
      return 2;
    case 0xf6:
    case 0xf7:
      return 0;
    case 0xf0:
      return null;
    default:
      return null;
  }
}

/**
 * Decode BLE-MIDI 1.0 timestamped events. Unsupported SysEx payloads are
 * ignored; channel voice and system real-time messages are returned as bytes.
 */
export function decodeBleMidiPacket(packet: ArrayLike<number>): number[][] {
  if (packet.length < 3) return [];
  const header = packet[0];
  if ((header & 0x80) === 0 || (header & 0x40) !== 0) return [];

  const messages: number[][] = [];
  let index = 1;
  let runningStatus: number | null = null;
  while (index < packet.length) {
    const timestamp = packet[index];
    if ((timestamp & 0x80) === 0) break;
    index += 1;
    if (index >= packet.length) break;

    let status = packet[index];
    const hasStatusByte = (status & 0x80) !== 0;
    if (hasStatusByte) {
      index += 1;
      if (status >= 0x80 && status <= 0xef) {
        runningStatus = status;
      } else if (status < 0xf8) {
        runningStatus = null;
      }
    } else if (runningStatus !== null) {
      status = runningStatus;
    } else {
      break;
    }

    const dataLength = midiMessageDataLength(status);
    if (dataLength === null) {
      // SysEx is not used by the StompFlow transport; skip through its terminator.
      if (status === 0xf0) {
        while (index < packet.length && packet[index] !== 0xf7) index += 1;
        if (index < packet.length) index += 1;
      }
      continue;
    }

    const data: number[] = [];
    while (data.length < dataLength && index < packet.length && (packet[index] & 0x80) === 0) {
      data.push(packet[index]);
      index += 1;
    }
    if (data.length !== dataLength) break;
    messages.push([status, ...data]);
  }
  return messages;
}
