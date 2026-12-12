# Live Pedalboard DSP and Master Transport

Date: 2026-12-12

## Decisions

- Use `react-native-audio-api@1.0.2` for native real-time audio and Web Audio for the browser preview. The package declares MIT licensing; Expo Go cannot load its native module, so device use requires a custom iOS/Android build.
- Keep microphone capture explicit and local. Ask for permission only after the user enables live input, default monitoring to off, and stop capture when the app or browser tab backgrounds. Do not enable background microphone access.
- Route the synth and live input through one chain: trim → overdrive → stereo chorus → reverb → master → output limiter. `SYNTH_ONLY`, `GUITAR_LINE`, and `HYBRID_MIX` select the audible sources; existing `.420` fields remain the saved source of truth.
- Put master Play/Stop in the shared studio header and use the same sequencer transport and MIDI clock as the Sequence screen.
- GitHub search found no suitable drop-in mobile/Teensy audio driver. `0700-AAM` is a Linux audio engine with AGPL/GPL licensing; `606-Inspired-Synth-Drums` is MIT DSP code without an audio driver; the PortAudio fork was last updated in 2018. No code was copied from those repositories.

## Actions

- Added native and web runtime adapters, a shared DSP graph, opt-in audio input selection, monitor controls, clear unsupported-build errors, and a global transport provider.
- Updated the Effects rack and shared studio header; synth notes, sequencer notes, and live input now use the same graph.
- Added graph-order, DSP parameter, bus-mode, limiter, and `.420` round-trip tests.

## Code reference

```ts
configurePedalboard({
  fx: state.fx,
  busMode: state.busMode,
  trimGain: state.trimGain,
  masterVolume: state.masterVolume,
});
```

```ts
// Input monitoring starts at zero; only an explicit user action opens the gate.
setMicrophoneMonitoring(enabled) {
  micInput.gain.value = enabled && currentBusMode !== 'SYNTH_ONLY' ? 0.2 : 0;
}
```

## Verification

- `pnpm run typecheck` passed.
- Audio/DSP and `.420` tests passed (5); existing MIDI tests passed (5).
- Expo web, iOS, and Android JavaScript exports completed; public Expo config parsed with the audio plugin.
- The browser preview rendered on phone and desktop-sized viewports.
- Native device audio, external interface routing, and latency still require validation in a custom app build on hardware.
