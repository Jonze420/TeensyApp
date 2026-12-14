# Static Publish Build Fix

**Date:** 2026-12-14  
**Project:** StompFlow Synth

## Failure

The latest static publish finished dependency installation, the API build, and the Expo Go bundle build. Container creation then failed because root `.replit` named `Synth.stomp-flow.org` as `publicDir`, but that directory does not exist.

The `static` deployment target was retained. The actual static site is the Expo web export; the previous build generated iOS and Android Expo Go bundles but did not generate the web directory that static hosting needs.

## Fix

The root publish build now runs only the web export, writes it into the excluded `builds/` output folder, and points static hosting at the generated `index.html`:

```toml
[deployment]
build = "pnpm --filter @workspace/stompflow-synth run export:web"
deploymentTarget = "static"
publicDir = "builds/stompflow-synth/pwa"
```

`export-platforms.cjs` now accepts a single target argument while retaining its all-target mode. The app package exposes `export:web` for the static publish hook. The `builds/` folder remains excluded from source archives and deployment inputs; the publish hook creates the web output after source setup.

## Verification

- Validated the root Replit configuration through its schema-aware update flow.
- `pnpm --filter @workspace/stompflow-synth run export:web` passed and produced `builds/stompflow-synth/pwa/index.html`.
- Web export size: 10.43 MB; build metadata reports `1.0.0(rev2)`.
- Full workspace typecheck passed.
- MIDI, pedalboard/audio, `.420`, and LOOPZ tests passed.
- The three-target ZIP was refreshed and integrity-checked at 15.35 MB.
- No publish retry was started; the user must click Publish.

The web target remains a static browser export, not an installable/offline PWA.
