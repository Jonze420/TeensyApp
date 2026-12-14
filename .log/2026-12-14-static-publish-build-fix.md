# Developer Log: Static Publish Build Fix

**Date:** 2026-12-14

## Diagnosis

The latest publish build successfully installed dependencies and completed the API and Expo bundle builds. It failed during static container creation because `.replit` pointed to the missing directory `Synth.stomp-flow.org`.

The project had selected a static target. Its Expo artifact build creates native Expo Go bundles, while a static deployment needs the web export with `index.html`. No environment secret or dependency-install failure caused this error.

## Change

The deployment config now generates the web target before packaging and serves the generated PWA/web directory:

```toml
[deployment]
build = "pnpm --filter @workspace/stompflow-synth run export:web"
deploymentTarget = "static"
publicDir = "builds/stompflow-synth/pwa"
```

The existing export script supports a target argument (`web`) as well as its default iOS/Android/web matrix. The new publish hook uses only the web target. All generated bundles remain under the excluded `builds/` folder.

## Checks

- Replit configuration validator accepted the updated `.replit`.
- Web-only export passed and produced `index.html` plus `build-info.json` for `1.0.0(rev2)`.
- Web output: 10.43 MB.
- Full workspace typecheck passed.
- MIDI tests: 5 passed; audio/project tests: 8 passed; LOOPZ tests: 7 passed.
- Three-target export ZIP passed integrity validation (15.35 MB).
- No credentials were read, copied, or logged.
- No publish was started; the next publish is user-initiated.
