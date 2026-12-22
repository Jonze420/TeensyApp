# 2026-12-22 — LOOPZ `.420` source integration check

## Repository reviewed

`https://github.com/Jonze420/Stompflow.synth` (`main`) contains a native `.420` transfer implementation. The codec is used by the ViewModel and Studio Session screen for document import/export, validates a selected file, requires a backup and explicit confirmation, imports to a new local session, and saves the original project plus audio in app-private storage for later export.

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

The linked repo's codec accepts project versions 1–2 and up to 24 LOOPZ tracks. The current Synth format accepts up to 8 layers. These differences mean the formats are not directly compatible: Synth currently rejects the linked repo's root format and has no adapter for its embedded `data.loopz.audioFiles`.

## What is already supported

Synth still imports the legacy `stompflow-preset` v1 ZIP (`preset.json` plus WAV files), converts it to local portable layers, and exports those layers inside Synth-format `.420` JSON. The supplied ZIP converted to 7 layers at 90 BPM / 2 bars (about 2.2 MB of portable audio payload).

## Checks

```text
Synth test:loopz — 7 passed
Synth test:audio — 14 passed
Linked repository tests include v1-to-v2 migration, v2 LOOPZ audio round-trip, backup/confirmation gating, and local transfer persistence.
```

The linked repository's developer log states imported LOOPZ audio is preserved for transfer but is not played by that repository's synth screen. This is file interchange, not live audio or cloud synchronization.

## Next step

Implement a dedicated `stompflow.420` v1–2 import adapter in Synth; decide whether reverse export must preserve the linked app's additional project fields before adding it.
