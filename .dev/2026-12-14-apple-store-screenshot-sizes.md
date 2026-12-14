# Apple Store Screenshot Size Additions

**Date:** 2026-12-14  
**App:** StompFlow Synth  
**App build label:** `1.0.0(rev2)`  
**Asset package:** `stompflow-synth-store-upload-pack-1.0.0-rev2.zip`

## Decisions

- Added still app-preview frames at 1920 × 886 landscape and 886 × 1920 portrait.
- Added iPhone screenshot captures at 2556 × 1179 landscape and 1179 × 2556 portrait.
- Added iPad screenshot captures at 2732 × 2048 landscape and 2048 × 2732 portrait.
- Kept the earlier 2622 × 1206 / 1206 × 2622 iPhone pair and 2752 × 2064 / 2064 × 2752 iPad pair in the package.
- Used the same responsive Synth route for the new image sizes so the requested target slot has a consistent screen.
- Labeled the preview-size PNGs as still frames only. They are not encoded App Store Preview videos.
- Captured from the generated Expo static web bundle after allowing it to render; these are not native device screenshots.

## Capture settings

The screenshot output dimensions are the CSS viewport dimensions multiplied by the Chromium scale factor:

```text
1920 × 886   = 960 × 443 CSS at 2×
886 × 1920   = 443 × 960 CSS at 2×
2556 × 1179  = 852 × 393 CSS at 3×
1179 × 2556  = 393 × 852 CSS at 3×
2732 × 2048  = 1366 × 1024 CSS at 2×
2048 × 2732  = 1024 × 1366 CSS at 2×
```

Capture command pattern:

```bash
chromium --headless --no-sandbox \
  --force-device-scale-factor=3 \
  --window-size=852,393 \
  --run-all-compositor-stages-before-draw \
  --virtual-time-budget=15000 \
  --screenshot=apple/iphone/synth-landscape-2556x1179.png \
  http://127.0.0.1:8765/
```

## Verification

- Checked each of the six new PNG dimensions with `file`.
- Visually checked landscape and portrait frames for responsive layout, readable controls, and loaded app content.
- The original app version/build revision did not change because this update only revises store media.
- Rebuilt the excluded store archive after updating the submission guide and package README.
- App Store Preview video encoding and native iOS/Android device verification remain separate tasks.
