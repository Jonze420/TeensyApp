# StompFlow Synth Store Upload Pack

**Build label:** `1.0.0(rev2)`  
**Prepared:** 2026-12-14

## Contents

- `headers/` — requested 3840 × 1646 and 1920 × 1280 header images, plus the 1024 × 500 Google/Amazon feature graphic.
- `screenshots/` — the six previously requested screenshot sizes. Each orientation was captured separately from the corresponding responsive route.
- `apple/app-preview-frames/` — 1920 × 886 landscape and 886 × 1920 portrait PNG still frames. These are framing references, not App Store Preview videos.
- `apple/iphone/` — additional 2556 × 1179 landscape and 1179 × 2556 portrait iPhone screenshots.
- `apple/ipad/` — additional 2732 × 2048 landscape and 2048 × 2732 portrait iPad screenshots.
- `screenshots/` also contains the requested 2622 × 1206 / 1206 × 2622 iPhone and 2752 × 2064 / 2064 × 2752 iPad pairs.
- `cross-store/google-huawei/phone/` — three 1080 × 1920 screenshots for phone portrait slots.
- `cross-store/google-huawei/landscape/` — four 1920 × 1080 feature screenshots for large-screen landscape slots.
- `amazon/fire-tablet/` — three 2560 × 1600 screenshots, an accepted Fire Tablet size.
- `icons/` — Google/Amazon 512 × 512 PNG and Apple 1024 × 1024 PNG.
- `STORE-SUBMISSION-FIELDS.md` — ready-to-copy store listing draft, current identifiers, privacy notes, owner-only fields, and official portal references.

## Capture and readiness notes

- Screenshots are from the Expo static web export and show the shared app interface; they are not native iOS or Android device captures.
- The screenshots were captured after the web export had bundled and loaded, using a 15-second render wait. Browser viewport scaling was set so the PNGs have the exact requested pixel dimensions.
- The six custom screenshots are:
  - `synth-landscape-2752x2064.png`
  - `synth-portrait-2064x2752.png`
  - `sequence-landscape-2622x1206.png`
  - `sequence-portrait-1206x2622.png`
  - `loopz-landscape-3840x2560.png`
  - `loopz-portrait-2560x3840.png`
- Additional Apple-targeted captures use the requested dimensions:
  - iPhone: 2556 × 1179 and 1179 × 2556, alongside the existing 2622 × 1206 and 1206 × 2622 pair.
  - iPad: 2732 × 2048 and 2048 × 2732, alongside the existing 2752 × 2064 and 2064 × 2752 pair.
- The 1920 × 886 and 886 × 1920 files are still PNG frames for preview composition. They are not video previews and cannot be uploaded in place of App Store Preview videos.
- Google Play, Amazon, and Huawei have store-specific image requirements, so use the platform folders instead of assuming every custom dimension is accepted everywhere.
- The current app icon source was converted to a 512 × 512 PNG under Google Play's 1 MB limit; the Apple icon export is 1024 × 1024 without alpha.
- The pack contains listing artwork and metadata only. It does not contain signed `.ipa` or `.aab` binaries.
- Publisher identity, support/privacy URLs, pricing, content ratings, privacy labels, and final native screenshot approval remain owner actions.
