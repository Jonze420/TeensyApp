# Developer Log: Multi-Platform Build Inputs

**Date:** 2026-12-13  
**Scope:** StompFlow Synth iOS, Android, and static web exports

## Decisions

- Keep one Expo Router source tree for iOS, Android, and web. Platform-specific notes live under `artifacts/stompflow-synth/platforms/`; generated bundles go to excluded `builds/stompflow-synth/{ios,android,pwa}/`.
- Preserve the pnpm workspace root manifests and lockfile because Expo depends on workspace resolution.
- Exclude local caches, uploaded references, developer-only docs, generated outputs, tests, and EAS-irrelevant app server/tool scripts from the appropriate build archive. Do not delete workspace files.
- Keep Replit deployment inputs distinct from EAS native inputs: Replit still needs `scripts/build.js` and `server/serve.js`.
- Use one coordinated `x.y.z(rev#)` revision for iOS, Android, Expo metadata, and web build metadata.
- Load only the four Inter weights used by the UI. Importing from the package root caused Metro to include 18 font files.
- Keep signing credentials in the Expo credential flow or secure secret storage. Never record credential values in logs or source.
- Label the web output as a static export until installability and offline behavior are implemented and verified.

## Implementation notes

The font loader now requests only these four assets through `expo-font`:

```ts
const studioFonts = {
  Inter_400Regular: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
  Inter_500Medium: require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'),
  Inter_600SemiBold: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
  Inter_700Bold: require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'),
};
```

Build entry points:

```sh
pnpm --filter @workspace/stompflow-synth run version:next
pnpm --filter @workspace/stompflow-synth run export:platforms
pnpm run typecheck
```

The version increment is a one-time action before a coordinated release, not a per-target action.

## Verification results

- Full workspace typecheck passed.
- MIDI tests passed: 5.
- Pedalboard/audio and `.420` tests passed: 8.
- LOOPZ tests passed: 7.
- iOS export passed: 10.36 MB.
- Android export passed: 11.37 MB.
- Static web export passed: 9.32 MB; `index.html` and `build-info.json` exist.
- All three target exports were packaged into `builds/stompflow-synth/stompflow-synth-exports-1.0.0-rev2.zip` (14.26 MB) with a README that distinguishes bundles from signed native installers.
- EAS source estimate after documented excludes: 2,178,841 tracked bytes across 168 files. This estimate is not an official cloud upload measurement.
- Current shared build label remains `1.0.0(rev2)`. The next revision was tested on a temporary copy only.

See `.dev/2026-12-13-build-upload-chart.md` for the upload include/exclude matrix, asset inventory, and credential-safety snippet.
