# 2026-12-12 — Offline LOOPZ and `.420` audio exchange

## Decisions

- Keep `.420` as the StompFlow Studios project format. Import the legacy LOOPZ preset ZIP as a migration source, then embed its converted audio in `.420`.
- Preserve the preset's BPM, bar count, metronome toggle, layer names, offsets, mute states, volume, filter, distortion, and fade-in/fade-out settings.
- Normalize imported layers to mono 16-bit PCM WAV at 22.05 kHz and the preset's loop length. Downmix stereo input before conversion.
- Keep audio local by default: app document files on native platforms and IndexedDB on web.
- Keep the LOOPZ panel modular, with Session, Layers, and `.420` Files modules. Dragging a ring handle sets its start offset for the next playback.

## Actions

- Added local LOOPZ capture, overdub, playback, metronome, layer mixer, recovery-on-background handling, and an expandable bottom drawer.
- Added safe import for StompFlow preset ZIP version 1. ZIP handling accepts stored/deflate entries, caps the archive and extracted payload at 40 MB, caps the manifest at 1 MB, and rejects unsupported WAV formats or more than eight tracks.
- Added `.420` audio export/import and legacy ZIP conversion in Projects. The ZIP import replaces only LOOPZ layers and clock settings after confirmation; synth, sequencer, and pedalboard settings stay unchanged.
- Updated the Pedalboard route to open the dedicated LOOPZ workspace and documented the audio storage and import behavior in `replit.md`.
- Preserved all prior dated logs in `.dev/`.

## Code reference

```ts
const samples = resamplePresetAudio(
  trimmed,
  decoded.sampleRate,
  22_050,
  Math.round(loopSeconds * 22_050),
);
```

Converted samples are encoded as WAV and included as `audioBase64` in each portable `.420` layer.

## Verification

- `pnpm run typecheck` — passed.
- `pnpm --filter @workspace/stompflow-synth run test:loopz` — 7 tests passed.
- `pnpm --filter @workspace/stompflow-synth run test:audio` — 6 tests passed.
- `pnpm --filter @workspace/stompflow-synth run test:midi` — 5 tests passed.
- Converted the supplied preset ZIP: seven tracks, 90 BPM, two bars, converted `.420` JSON about 2.2 MB.
- Rebuilt the Expo preview and checked LOOPZ at 320 px, 402 px, 768 px, and 1280 px widths. Checked the Synth, Pedalboard, and Sequencer routes in the preview.

## Remaining device verification

- The browser preview confirms web rendering only. Test microphone capture, overdub timing, storage recovery, and device audio routing on custom iOS and Android builds before relying on the native audio path.
