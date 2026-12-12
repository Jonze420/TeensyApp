# Teensy MIDI Transport — Developer Log

## 2026-12-12 — Scope and protocol findings

### Decisions

- Implement both BLE-MIDI and USB-MIDI for the StompFlow Synth app.
- Keep the browser preview useful and report which transports its browser can access.
- Keep the project’s `.420` file format unchanged.
- Use the supplied JamFlow 24-PPQN, transport, and CC mappings as the app-side contract.
- Do not claim physical Teensy validation unless compatible hardware is available.

### Actions

- Inspected the Expo app and confirmed it has no MIDI transport dependency.
- Inspected the supplied BLE bridge and Teensy synchronization header.
- Reconciled the supplied bridge with later attached HTML prototypes and the BLE-MIDI profile. The ZIP bridge contains incorrect UUIDs; the later prototypes contain the standard service and characteristic UUIDs.
- Checked current Expo and MIDI integration options. `react-native-midi-api` documents native USB-MIDI support on iOS and Android, but BLE-MIDI is not yet implemented there.
- Confirmed Expo Go does not automatically provide arbitrary native modules. The app reports that native hardware transport needs a custom native build.
- Checked Replit’s current mobile-app documentation: its standard preview uses Expo Go; EAS CLI and EAS Build are not supported; the docs do not specify a tested custom-native-module preview workflow for this project.
- The user confirmed both browser and custom native transport paths should be implemented.
- Rejected `react-native-ble-manager` 14.1.0 because the registry’s release-age safeguard blocked its just-published version; installed the mature 13.0.3 release instead.

### Verified transport libraries

- `react-native-midi-api` 0.2.0 — MIT — native USB-MIDI on iOS and Android; browser Web MIDI passthrough; BLE is not included.
- `react-native-ble-manager` 13.0.3 — Apache-2.0 — BLE GATT on iOS and Android; Expo integration requires a custom native build and the package requires React Native’s New Architecture.
- Use the browser’s Web MIDI and Web Bluetooth APIs on supported browsers. In Expo Go, native MIDI modules are unavailable; report that limit rather than simulating a connection.

### MIDI protocol snippets

MIDI real-time transport bytes from the supplied Teensy header:

```text
Clock: 0xF8 (24 pulses per quarter note)
Start: 0xFA
Stop:  0xFC
```

The supplied firmware advances each 16th-note step every six MIDI clock pulses:

```cpp
if (b == 0xF8) {
  clockTicks++;
  if (clockTicks % 6 == 0) advancePlayheads();
}
```

The supplied `.420` CC map:

```text
CC 1  -> mgPitchDepth
CC 71 -> resonance
CC 72 -> ampRelease
CC 73 -> ampAttack
CC 74 -> cutoff
CC 75 -> ampDecay
CC 76 -> mgFilterDepth
CC 79 -> ampSustain
```

Standard BLE-MIDI identifiers from the later HTML prototype and BLE-MIDI profile:

```text
Service:        03b80e5a-ede8-4b33-a751-6ce34ec4c700
Characteristic: 7772e5db-3868-4112-a1a9-f2669d106bf3
```

The ZIP bridge uses different UUIDs and must not be used as the transport contract.

### Current implementation status

- Added a hardware MIDI rack pane with BLE scan/connect/reconnect/disconnect, USB MIDI input/output selection, status, errors, and platform compatibility guidance.
- Routed touch keyboard, arpeggiator, sequencer notes, mapped CC, and 24-PPQN Start/Clock/Stop through the selected output. Incoming MIDI notes/CC update the synth; incoming realtime transport drives the sequencer and updates BPM.
- Added pure BLE-MIDI timestamp packet encoding/decoding and tests for timestamps, running status, note/CC/clock data, invalid packets, and CC scaling.
- Configured native BLE permission/build plugin; `react-native-midi-api` supplies USB-MIDI and browser Web MIDI, while `react-native-ble-manager` supplies native BLE-MIDI.
- Expo Go does not contain the native modules; the app shows that a custom native build is required for phone hardware support.
- Added a Synth voice picker that lists all eight factory presets plus saved user patches, shows the active preset, and applies the selection to the live patch/MIDI output.
- The picker uses a labeled button, expanded state, selectable options, a close control, and a scrollable modal list with touch-sized targets.
- Full workspace typecheck, five BLE-MIDI protocol tests, Expo export for iOS/Android/Web, and diff whitespace checks passed.
- Phone and desktop previews show the Synth rack and voice selector; the preview screenshot cannot interact with the modal, so its open/select flow was verified by implementation review and the successful platform builds, not by a live click test.
- No physical Teensy or USB/BLE-MIDI adapter is available for validation in this workspace.

### Protocol implementation snippet

```ts
const timestamp = Math.trunc(timestampMs) & 0x1fff;
return [
  0x80 | ((timestamp >> 7) & 0x3f),
  0x80 | (timestamp & 0x7f),
  ...message,
];
```

### Voice picker implementation snippet

```tsx
<Pressable
  accessibilityRole="button"
  accessibilityState={{ expanded: voicePickerOpen }}
  onPress={() => setVoicePickerOpen(true)}
>
  <Text>Select synth voice</Text>
</Pressable>
```
