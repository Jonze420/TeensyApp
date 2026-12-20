# Build and Upload Input Chart

**Date:** 2026-12-13  
**Project:** StompFlow Synth  
**Current shared build label:** `1.0.0(rev2)`

## Verified target exports

| Target | Local output | Export size | What this verifies |
| --- | --- | ---: | --- |
| iOS | `builds/stompflow-synth/ios/` | 10.36 MB | Expo JavaScript bundle and iOS assets |
| Android | `builds/stompflow-synth/android/` | 11.37 MB | Expo JavaScript bundle and Android assets |
| Web | `builds/stompflow-synth/pwa/` | 9.32 MB | Static web export and route files |

All three outputs are also packaged in `builds/stompflow-synth/stompflow-synth-exports-1.0.0-rev2.zip` (14.26 MB, 181 files). The archive contains no credential values.

These are local Expo exports, not signed IPA/APK builds. The web output is a static browser export, not an installable or offline-ready PWA; it has no verified web manifest or service worker.

## Upload input chart

| File or group | Upload status | Reason |
| --- | --- | --- |
| Root `package.json`, `pnpm-workspace.yaml`, and `pnpm-lock.yaml` | Include | Resolve the monorepo and preserve the pinned dependency graph |
| `artifacts/stompflow-synth/app.json`, `eas.json`, and `package.json` | Include | Expo identity, build profiles, app metadata, and app dependencies |
| `artifacts/stompflow-synth/app/`, `components/`, `contexts/`, `constants/`, `hooks/`, and runtime `lib/` | Include | Shared iOS, Android, and web app source |
| Required workspace packages and their manifests | Include | Keep pnpm workspace resolution intact |
| `artifacts/stompflow-synth/assets/images/icon.png` | Include | App icon and web favicon referenced by `app.json` |
| Inter regular, medium, semibold, and bold font files | Include | The four weights referenced by the shared UI |
| `assets/images/icon-generated.png` | Exclude from build uploads; retain in workspace | No app source or app configuration references this duplicate-size image |
| `node_modules/` | Exclude from EAS source archive | Reinstall dependencies from the workspace manifests and lockfile |
| `.cache/`, `.local/`, `attached_assets/` | Exclude from build archives | Local caches and reference inputs are not runtime source |
| `.dev/`, `.log/`, `.skills/`, `.agent-guides/` | Exclude from build archives; retain in workspace | Developer notes, skills, and handoff material are not app runtime inputs |
| Local `.env` files and signing material (`.jks`, `.p8`, `.p12`, `.key`, `.pem`, `.mobileprovision`) | Exclude from EAS and Replit deployment archives | Credentials must stay in secure platform storage |
| `builds/`, legacy `generated-artifacts/`, app `static-build/`, and generated native directories | Exclude from source archives | Rebuilt outputs must not be uploaded as inputs |
| App `scripts/`, `server/`, `platforms/`, and `*.test.*` / `*.spec.*` files | Exclude from EAS native build archive | Developer tooling, the Replit web server, platform notes, and tests are not needed by native compilation |

Applying the documented EAS exclusions leaves an estimated 2,180,330 bytes across 170 current workspace files before compression and dependency installation. This is a local source-file estimate, not an EAS-reported upload size.

Replit's app deployment still needs the app's `scripts/build.js` and `server/serve.js`; the Replit ignore rules do not exclude those. The EAS-only exclusions do not delete any workspace files.

## Safe credential handling

No secret values belong in this chart, a source file, an export, or a shell transcript. The local iOS, Android, and web exports above do not require signing credentials.

```sh
# Credential names only. Configure values through the secure platform flow;
# never paste values into a Markdown log or checked-in environment file.
# EXPO_TOKEN=<managed in Replit Secrets or the Expo secure environment, if needed>
# Apple signing credentials=<managed through the Expo credential flow>

pnpm --filter @workspace/stompflow-synth run export:platforms
```

Replit-managed Expo session material is injected by the environment when needed. Do not copy it into `.env`, build metadata, or logs.

## Shared build revision

`platforms/build-version.json` is the shared version source. The current coordinated source uses version `1.0.0`, revision `2`; `app.json` carries matching iOS and Android native build numbers and Expo metadata.

```sh
# Run once before a coordinated release; then build every target from this source state.
pnpm --filter @workspace/stompflow-synth run version:next
pnpm --filter @workspace/stompflow-synth run export:platforms
```

The generated web folder includes `build-info.json` with the same `x.y.z(rev#)` label. Do not run the version increment separately per platform.

## Build checks recorded

- `pnpm run typecheck` passed.
- MIDI, pedalboard/audio, `.420`, and LOOPZ test suites passed.
- iOS, Android, and static web exports completed with the sizes above.
- Direct font-file imports reduced each Expo export from 18 Inter font files to the four weights used by the app.
- The next shared revision was tested against a temporary copy; the checked-in project remains at `1.0.0(rev2)`.
