# Store Upload Assets and Listing Copy

**Date:** 2026-12-14  
**App:** StompFlow Synth  
**Build label:** `1.0.0(rev2)`

## Decisions

- Rendered screenshots from the current Expo static web export after the bundle completed and a 15-second render wait. The Expo preview route resolved to `+not-found`, so the pack uses the built static routes instead of presenting that failed preview as an app screenshot.
- Captured each requested orientation as a responsive screen at its own viewport, rather than rotating a landscape image sideways.
- Kept the six exact custom screenshot sizes and added store-specific screenshot sets for Google Play, Amazon Fire Tablet, and Huawei because their accepted ratios/resolutions differ.
- Used the same generated synth hero for both requested title headers, then created the official 1024 × 500 Google/Amazon banner derivative.
- Marked missing legal seller/support/privacy information for owner entry. Did not invent account, pricing, rating, legal, or support details.
- Kept the assets and packaged ZIP in the excluded `builds/` folder. No signed iOS or Android binary was created.

## Capture method

The static Expo export produces files such as `sequence.html` and `loopz.html`. A temporary local capture server mapped extensionless app routes to those generated HTML files so Expo Router saw `/sequence` and `/loopz`.

The pixel-size rule was:

```text
cssWidth  = outputWidth  / deviceScaleFactor
cssHeight = outputHeight / deviceScaleFactor
chromium --headless --force-device-scale-factor=N \
  --window-size=cssWidth,cssHeight \
  --screenshot=output.png --virtual-time-budget=15000 route
```

This produced exact pixel dimensions while preserving responsive layouts at the target device CSS sizes.

## Store-spec decisions

- Apple’s official screenshot table confirms `1206 × 2622` for the medium Dynamic Island iPhone and `2064 × 2752` for the 13-inch iPad. Both orientations are included.
- Google Play uses 9:16 phone and 16:9 landscape screenshots. Its four 1920 × 1080 large-screen screenshots and three 1080 × 1920 phone screenshots are separate from the custom requested set.
- Amazon Fire Tablet accepts `2560 × 1600`; the requested `3840 × 2560` size is not in Amazon’s accepted list, so a distinct 2560 × 1600 set is included.
- Huawei’s referenced HarmonyOS phone/tablet guidance uses 1920 × 1080 landscape and 1080 × 1920 portrait; the matching cross-store screenshots are included. Confirm the actual AppGallery app type in its portal.

## Result

- Requested headers: `3840 × 1646`, `1920 × 1280`.
- Requested screenshots: six exact landscape/portrait sizes.
- Additional store assets: 4 Google/Huawei landscape shots, 3 Google/Huawei phone shots, 3 Amazon Fire Tablet shots, 1024 × 500 feature graphic, 512 Google/Amazon icon, and 1024 Apple icon.
- Listing document: `STORE-SUBMISSION-FIELDS.md`, with platform text, current identifiers, privacy review notes, official references, and unresolved owner fields.
- Upload archive: `builds/stompflow-synth/stompflow-synth-store-upload-pack-1.0.0-rev2.zip`.
- Verified all requested image dimensions, icon alpha/size properties, key copy character limits, archive integrity, and ignored-output placement.
