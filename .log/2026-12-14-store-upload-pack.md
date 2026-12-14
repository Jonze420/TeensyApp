# Developer Log: Store Upload Pack

**Date:** 2026-12-14  
**Build:** `1.0.0(rev2)`

## Work completed

- Generated original dark synth studio hero art in the project palette and composited legible store title copy on it.
- Exported header images at 3840 × 1646 and 1920 × 1280, plus a 1024 × 500 Google Play/Amazon feature image.
- Captured six requested screenshot sizes as independent landscape and portrait layouts:
  - Synth: 2752 × 2064 and 2064 × 2752.
  - Sequencer: 2622 × 1206 and 1206 × 2622.
  - LOOPZ: 3840 × 2560 and 2560 × 3840.
- Added Google Play/Huawei screenshot sets at 1920 × 1080 and 1080 × 1920; added Amazon Fire Tablet images at 2560 × 1600.
- Prepared a 512 × 512 Google/Amazon app icon with alpha under the 1 MB Google limit and a 1024 × 1024 Apple icon without alpha.
- Wrote `platforms/store/STORE-SUBMISSION-FIELDS.md` with shared ready-to-paste copy, platform field maps, project identifiers, privacy/permission notes, owner-only fields, and current official reference links.
- Added pack README and linked the store documentation from platform docs.
- Recorded the used media-generation skill in `.skills/` and updated its index.

## Capture and packaging notes

The capture uses the generated web export, not a native simulator. The Replit Expo preview route returned `+not-found`; the static export's HTML routes were served locally with an extensionless route fallback. The capture waited 15 seconds for the rendered app before producing store images. No application source or native project configuration changed.

```bash
chromium --headless --force-device-scale-factor=2 \
  --window-size=1376,1032 \
  --screenshot=synth-landscape-2752x2064.png \
  --virtual-time-budget=15000 http://127.0.0.1:18439/
```

The iOS/Android native layouts, permissions, audio routing, and external MIDI hardware still require native build verification. The package contains no signed `.ipa` or `.aab`.

## Verification

- Confirmed all requested screenshot and header dimensions with ImageMagick.
- Confirmed the Google/Amazon icon is 512 × 512 RGBA PNG and 301,334 bytes.
- Confirmed the Apple icon is 1024 × 1024 RGB PNG.
- Checked title, short description, subtitle, promo text, and keyword character counts against listed limits.
- Verified Google Play, Apple, Amazon, Samsung, and Huawei listing guidance using official storefront documentation.
- Checked ZIP integrity: `builds/stompflow-synth/stompflow-synth-store-upload-pack-1.0.0-rev2.zip` (4,487,842 bytes, 23 files).
- Confirmed the output archive remains ignored under `builds/`.
- Marked legal publisher, support/privacy URLs, pricing, ratings, privacy forms, and signed native binaries as owner/submission blockers.
