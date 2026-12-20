# Change log — 2026-12-20

- Diagnosed the `react-native-audio-api` missing-native-module error in the Expo preview.
- Confirmed the package and Expo config plugin are present; Expo Go does not contain this custom native module, so the native DSP cannot run there.
- Kept the native audio implementation and its explicit failure status; an Expo Go audio shim would not verify or preserve the required real-time DSP path.
- Rechecked the mobile app: typecheck passed; 10 audio/pedalboard tests, 5 MIDI tests, and 7 LOOPZ tests passed.
- Android development build remains in progress. iOS internal build is blocked by missing Expo distribution credentials; physical-device testing remains pending.
