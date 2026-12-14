# Platform and Device Build Map

StompFlow Synth uses one shared Expo Router app for iOS, Android, and web. Keep
routes, synth state, audio, MIDI, and project-format code in the existing shared
app folders. Do not fork screens per platform unless an API truly requires a
platform-specific implementation.

## Targets

| Target | Development notes | Exported output | Native binary |
| --- | --- | --- | --- |
| iOS | [iOS devices](ios/README.md) | `builds/stompflow-synth/ios/` | EAS development build |
| Android | [Android devices](android/README.md) | `builds/stompflow-synth/android/` | EAS development APK |
| PWA/web | [PWA and web](pwa/README.md) | `builds/stompflow-synth/pwa/` | Static web export |

The exported iOS and Android folders contain JavaScript/assets, not signed
`.ipa` or `.apk` files. Native binaries use the existing EAS development
profile. Build outputs and local workspace material are excluded from EAS and
Replit deployment inputs.

The root static publish config runs the web-only export first, then serves
`builds/stompflow-synth/pwa/`. This is a static web export, not yet an
installable/offline PWA.

Store artwork, platform-specific screenshot sets, and submission-field drafts
are documented in [store/](store/).

## Build commands

Export all three JavaScript targets:

```bash
pnpm --filter @workspace/stompflow-synth run export:platforms
```

Increment the shared revision once before preparing a coordinated release. Pass
a new semantic version only when changing the `x.y.z` portion:

```bash
pnpm --filter @workspace/stompflow-synth run version:next
pnpm --filter @workspace/stompflow-synth run version:next -- 1.0.1
```

Each target built from that source revision uses the same label, such as
`1.0.0(rev3)`. The revision is also written to iOS `buildNumber`, Android
`versionCode`, Expo config `extra`, and the web export's `build-info.json`.
Build all platforms from the same commit to keep their revision aligned.

## Shared workspace inputs

The build context retains the workspace manifests, lockfile, shared libraries,
Expo app source, and app assets. It excludes large local caches, installed
dependencies, uploaded references, dated logs, skills, agent guides, and
generated output. Do not remove shared workspace packages just to reduce archive
size; trace their imports and preserve the workspace lockfile.
