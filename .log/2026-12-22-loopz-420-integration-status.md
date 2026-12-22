# 2026-12-22 — LOOPZ `.420` source adapter

## Repository reviewed

`https://github.com/Jonze420/Stompflow.synth` (`main`) contains a native `.420` transfer implementation. Synth now reads that project's embedded LOOPZ payload and maps supported audio/track fields into its own local layer store.

## Format difference

```text
Linked repository:
  format = "stompflow.420"
  formatVersion = 1 or 2
  data.loopz = {
    format: "stompflow-loopz", version: 1,
    preset: { format: "stompflow-preset", version: 1, tracks: [...] },
    audioFiles: { "track-1.wav": "<base64 WAV>", ... }
  }

Current Synth artifact:
  format = "stompflow-studios-420"
  version = "4.2.0"
  loopzMetadata.layers = [{ audioBase64, sampleRate, durationMs, ... }]
```

The linked repo's codec accepts project versions 1–2 and up to 24 LOOPZ tracks. Synth accepts up to 8 layers and now rejects a source file with more than 8 rather than truncating tracks.

## What is already supported

Synth imports the legacy `stompflow-preset` v1 ZIP (`preset.json` plus WAV files) and the linked project's `.420`; both convert into Synth's canonical `stompflow-studios-420` JSON export. The supplied ZIP converted to 7 layers at 90 BPM / 2 bars (about 2.2 MB of portable audio payload).

For the linked `.420` import, Synth maps source title, BPM, bars, click state when present, audio, layer name, volume, and mute. It downmixes supported stereo WAV to mono and resamples audio to 22.05 kHz. Synth retains its existing synth, sequencer, pedalboard, and master settings. Source track colors and unrelated source project fields are not represented in the current Synth model.

```ts
const converted = convertStompFlow420Project(parsed);
await loopz.replacePortableLayers(converted.layers);
update({ loopzSync: false, loopzBpm: converted.bpm, loopzBars: converted.bars });
```

## Checks

```text
Synth test:loopz — 9 passed
Synth test:audio — 14 passed
Synth package typecheck — passed
Linked repository source tests cover v1-to-v2 migration, v2 LOOPZ audio round-trip, backup/confirmation gating, and local transfer persistence.
```

The linked repository's developer log states imported LOOPZ audio is preserved for transfer but is not played by that repository's synth screen. This is file interchange, not live audio or cloud synchronization.

## Initial audit notes

The converter is validated against source-shaped fixtures, not a real exported `.420` file from the linked app. Request a sample file for device-level verification. At the time of this initial audit, reverse export was not implemented.

## Follow-up — separate LOOPZ `.420` export

- Added a Projects action that writes a standalone, shareable
  `stompflow.420` v2 file containing LOOPZ session tempo, bars, click state,
  layer metadata, and embedded WAV audio. The filename ends in `-loopz.420`.
- Kept the existing Synth-native `stompflow-studios-420` v4.2.0 project export
  unchanged. The new action exports LOOPZ data only and does not replace or
  rewrite Synth patches, patterns, sequencer, or pedalboard state.
- The shared format allows up to eight Synth-supported LOOPZ layers and follows
  the existing 10 MB `.420` transfer limit. Larger projects should continue to
  use the existing LOOPZ preset ZIP export.
- Added round-trip fixture coverage for the generated shared envelope, audio,
  timing, click, and supported layer values; the shared export itself preserves
  volume, mute, offset, filter, distortion, fade-in, and fade-out. The Synth
  adapter does not retain source trim ranges or track colors.
- Verified Synth workspace typecheck; LOOPZ tests (11), audio tests (14), MIDI
  tests (5); and iOS/Android JavaScript bundle exports.
- Commit `28b9f85` is pushed to
  [Jonze420/TeensyApp branch `agent/loopz-v2-export`](https://github.com/Jonze420/TeensyApp/tree/agent/loopz-v2-export).
  It is not merged into `main`. Native device sharing and import from a real
  LOOPZ-exported file remain unverified.
