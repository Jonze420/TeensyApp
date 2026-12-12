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
- Confirmed the supplied BLE driver uses the standard BLE-MIDI service and a single writable/notifiable characteristic.
- Checked current Expo and MIDI integration options. The available React Native MIDI API documentation lists native USB-MIDI support on iOS and Android, but BLE-MIDI support is not confirmed there; do not treat that package as a complete solution without verifying its exact version and platform support.
- Confirmed Expo Go does not automatically provide arbitrary native modules. A native MIDI implementation must be reconciled with this app’s SDK/build constraints before choosing dependencies.
- Checked Replit’s current mobile-app documentation: its standard preview uses Expo Go; EAS CLI and EAS Build are not supported; the docs do not specify a tested custom-native-module preview workflow for this project.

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

BLE-MIDI identifiers in the supplied bridge:

```text
Service:        03b80e5a-0000-1000-8000-00805f9b34fb
Characteristic: 7772e5d0-0000-1000-8000-00805f9b34fb
```

### Current implementation status

- Research and protocol reconciliation are underway.
- Current package research does not identify one verified Expo-Go-compatible library that provides both native BLE-MIDI and USB-MIDI.
- A native implementation needs an approved custom native-module/build path; otherwise the available browser APIs would be limited to browsers that support Web Bluetooth/Web MIDI.
- No hardware transport code has been changed yet.
- No physical Teensy or USB/BLE-MIDI adapter is available for validation in this workspace.
