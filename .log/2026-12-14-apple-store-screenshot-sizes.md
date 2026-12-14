# Developer Log — Apple Store Screenshot Size Additions

**Date:** 2026-12-14  
**Project:** StompFlow Synth  
**App build:** `1.0.0(rev2)`  
**Deliverable:** `builds/stompflow-synth/stompflow-synth-store-upload-pack-1.0.0-rev2.zip`

## Request

Extend the existing store upload pack with iPhone app-preview frame sizes `1920 × 886` and `886 × 1920`, iPhone screenshot sizes `2556 × 1179`, `1179 × 2556`, `2622 × 1206`, and `1206 × 2622`, plus iPad screenshot sizes `2732 × 2048`, `2048 × 2732`, `2752 × 2064`, and `2064 × 2752`.

## Implementation

- Rendered six additional PNG captures from the Expo static web export: two preview-size still frames, two iPhone screenshots at 2556 × 1179 and 1179 × 2556, and two iPad screenshots at 2732 × 2048 and 2048 × 2732.
- Retained the prior iPhone 2622 × 1206 / 1206 × 2622 and iPad 2752 × 2064 / 2064 × 2752 captures already in the pack.
- Used device-scale factors to preserve mobile/tablet responsive layout while producing exact output pixels.
- Updated the Apple App Store Connect section to point to the correct iPhone/iPad assets and to distinguish PNG still frames from uploadable video previews.
- Updated both package documentation files and refreshed the ZIP.

## Relevant capture code

```bash
chromium --headless --no-sandbox --disable-gpu \
  --force-device-scale-factor=2 \
  --window-size=960,443 \
  --run-all-compositor-stages-before-draw \
  --virtual-time-budget=15000 \
  --screenshot=apple/app-preview-frames/stompflow-preview-landscape-1920x886.png \
  http://127.0.0.1:8765/
```

For this example, `960 × 443` CSS pixels at scale factor `2` produce a `1920 × 886` PNG. The matching portrait frame uses a `443 × 960` CSS viewport at scale factor `2`.

## Decisions and caveats

- These are web-export screenshots, not captures from native iPhone/iPad builds.
- The two app-preview dimensions are delivered as still PNG frames only. App Store Connect's App Preview submission uses video assets; the pack does not pretend these PNGs are videos.
- No signed `.ipa` or `.aab` was generated. Store media updates do not increment the app build revision.
- The store listing guide still requires publisher-owned support, privacy, pricing, rating, and legal values.

## Verification result

- All six new PNG files exist and `file` reports the exact requested width/height for each.
- Opened sample landscape/portrait captures and confirmed the Synth interface loaded.
- Refreshed the pack README and submission guide, rebuilt the ZIP, and checked archive integrity.
