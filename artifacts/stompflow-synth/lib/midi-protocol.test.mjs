import assert from 'node:assert/strict';
import test from 'node:test';
import {
  controllerToParameterValue,
  decodeBleMidiPacket,
  encodeBleMidiPacket,
  parameterToControllerValue,
} from './midi-protocol.ts';

test('BLE-MIDI encoding carries the 13-bit timestamp in header and timestamp bytes', () => {
  assert.deepEqual(encodeBleMidiPacket([0x90, 60, 100], 0x1234), [
    0xa4, 0xb4, 0x90, 60, 100,
  ]);
});

test('BLE-MIDI decoding handles note messages and multiple timestamped events', () => {
  const packet = [
    0x80, 0x81, 0x90, 60, 100,
    0x82, 0x80, 60, 0,
    0x83, 0xf8,
  ];
  assert.deepEqual(decodeBleMidiPacket(packet), [
    [0x90, 60, 100],
    [0x80, 60, 0],
    [0xf8],
  ]);
});

test('BLE-MIDI decoding supports channel running status', () => {
  assert.deepEqual(decodeBleMidiPacket([
    0x80, 0x81, 0x90, 60, 100,
    0x82, 61, 90,
  ]), [
    [0x90, 60, 100],
    [0x90, 61, 90],
  ]);
});

test('BLE-MIDI decoding rejects invalid headers and malformed timestamps', () => {
  assert.deepEqual(decodeBleMidiPacket([0x00, 0x81, 0x90, 60, 100]), []);
  assert.deepEqual(decodeBleMidiPacket([0x80, 0x01, 0x90, 60, 100]), []);
  assert.throws(() => encodeBleMidiPacket([], 0), RangeError);
  assert.throws(() => encodeBleMidiPacket([60, 100], 0), RangeError);
});

test('StompFlow controller mappings scale between patch ranges and MIDI 0–127', () => {
  assert.equal(parameterToControllerValue(74, 40), 0);
  assert.equal(parameterToControllerValue(74, 12000), 127);
  assert.equal(parameterToControllerValue(71, 7.5), 64);
  assert.deepEqual(controllerToParameterValue(79, 127), { key: 'ampSustain', value: 1 });
  assert.deepEqual(controllerToParameterValue(72, 0), { key: 'ampRelease', value: 0.01 });
  assert.equal(parameterToControllerValue(7, 50), null);
});
