# Developer log: iOS App Store build preparation

Date: 2026-12-20

## Request and selected version

Prepared StompFlow Synth for an iOS App Store build. The selected marketing version is `1.1.0`. The configured application identity remains `com.stompflow.synth`, with Expo project ID `4bff87cf-a281-4683-bd55-b99249c4169d`.

## Decision process

Expo Launch owns native store build-number assignment for its App Store flow. Incrementing local `ios.buildNumber` or `android.versionCode` before Launch would compete with that flow. The normal coordinated-build script therefore remains unchanged in behavior. A separate store path increments the shared source revision while leaving native counters in place:

```sh
pnpm --filter @workspace/stompflow-synth run version:store -- 1.1.0
```

This produced `1.1.0(rev3)`. The app still declares iOS build number `2` and Android version code `2`; Expo Launch is expected to set the native store counters. The platform exporter now accepts valid positive counters when its version state records `nativeBuildNumbersManagedBy: "expo-launch"`, while ordinary coordinated exports still require both counters to equal the shared revision.

Expo's compatibility check recommended newer SDK patch releases. Those versions were older than the workspace's 24-hour minimum release age, so the app was aligned to Expo `58.1.4`, Expo Blur `58.0.7`, Expo Router `58.1.1`, and React Native Worklets `0.13.3`.

## Code and configuration changes

- Added `version:store` to the synth package scripts and implemented the store-managed build-number mode in `scripts/version-next.cjs`.
- Updated `scripts/export-platforms.cjs` to validate the Launch-managed version state without weakening checks for normal builds.
- Updated `platforms/README.md` and `replit.md` to distinguish coordinated releases from Expo Launch releases.
- Set Expo app version and shared build-version metadata to `1.1.0(rev3)`.
- Kept the iOS bundle ID, project ID, and native counters unchanged.

## Verification

- `expo install --check`: passed; dependencies are up to date.
- App typecheck: passed.
- MIDI tests: 5 passed.
- Audio and pedalboard tests: 10 passed.
- LOOPZ tests: 7 passed.
- Release metadata and `git diff --check`: passed.
- Dependency license scan found MPL-2.0 `lightningcss` and dual-licensed (BSD-3-Clause or GPL-2.0) `node-forge` under Expo's build-tool chain; neither was added as an app runtime dependency.
- Package installation reported an existing `zod-validation-error` peer-version warning; the package is a dev dependency and is not part of the production app bundle.
- iOS, Android, and PWA JavaScript bundle export: passed at 11.55 MB, 12.56 MB, and 10.68 MB respectively. These are JavaScript exports, not signed native binaries.

## Store publishing boundary

The Expo Launch session check did not report a failed or completed App Store workflow, so there is no recorded Launch build error to diagnose from that session. Replit requires the current app source to be republished before starting Expo Launch. The app owner must then start the App Store flow in Publishing and complete the Apple account/signing prompts. Launch builds and uploads to App Store Connect; TestFlight validation and Apple review submission remain separate steps.

The earlier missing native audio module message came from the Replit/Expo preview runtime. The native audio package is present in the app and configured through its Expo plugin; the App Store build is the native build that must validate this module.
