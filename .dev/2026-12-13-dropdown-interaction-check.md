# Dropdown Interaction Check

**Date:** 2026-12-13  
**Scope:** Continue verification of the new shared Input, Output, Save, and Load controls.

## Result

The four menus and their selection actions are present in the app, with stable test IDs on their triggers and actions. Visual checks already confirm the controls fit the tested phone, landscape, and tablet layouts.

## Code and action

Attempted to locate the Input menu trigger on the connected Expo device:

```ts
await mcpExpo_automationFindView({
  projectRoot: "/home/runner/workspace/artifacts/stompflow-synth",
  testID: "header-menu-input",
});
```

The Expo automation service returned that no device target was connected. It can drive a local device through the Expo tunnel or a cloud simulator session. No cloud simulator was started because its use is billable and had not been approved.

## Decision

- Keep the interaction checks open rather than claiming them as verified.
- Avoid starting a metered simulator session without the user's choice.
- Physical USB, BLE-MIDI, and external audio checks still require attached hardware; existing MIDI, audio, LOOPZ, typecheck, and iOS/Android bundle checks remain passed.

## Next step

Connect a local test device, approve a cloud simulator session for UI-only checks, or leave the device-dependent checks queued.

## Follow-up

The user confirmed that a local BLE-MIDI peripheral is ready. Retrying the Expo automation lookup still returned no app-device target. A BLE peripheral alone is not enough: the phone or tablet running StompFlow Synth must also be reachable through the local Expo automation tunnel. A cloud simulator cannot pair with the user's physical BLE peripheral.

The user chose to connect the app device. A second automation lookup still found no target, and this workspace has no ADB installation or attached Android device. The workspace cannot pair or attach the user's phone on its own, so device interaction remains blocked until the local Expo automation connection is established.

## Expo device diagnosis

The user confirmed that both Android and iOS devices are connected to the Expo link. Metro logs confirm both platforms bundle the app, but then report missing `ReactNativeMidiApi`, `BleManagerModule`, and `react-native-audio-api` native modules. The devices are reaching the development server, but the current Expo Go runtime does not contain these custom native modules.

The app's `app.json` already configures the required native plugins. Hardware verification needs an Expo development build installed on each device; opening the Expo Go link alone cannot exercise BLE-MIDI or native audio. Do not start cloud builds until the user confirms that path.

## Native build readiness

The user approved preparing both platform builds. The repository currently has no `eas.json`, no EAS project ID, and no declared Expo owner. A read-only build lookup using the current managed Expo identity was rejected as unauthorized, so the correct existing Expo project/account is not established. No cloud build was started.

Before building, obtain the correct Expo project page or have the user connect the Expo account that owns it. Then add or verify development profiles in `eas.json`, link the app to that project, confirm the GitHub repository is connected, and start the iOS and Android development builds.

The user supplied an Expo project page. The public page redirects to Expo login, and the connected Expo API reports that the supplied owner/slug does not identify an existing project. Retrying after attaching the authorized Expo integration produced the same result. Do not create a replacement project without the user's choice because it would have a different project identity and device link.

The user then supplied the StompFlow LOOPZ Expo project page. Expo's build lookup returned no build records for that project name, while the Synth project name remains unrecognized. The LOOPZ project may be a separate app identity; do not build Synth under it without confirmation because native app identifiers and installed builds could conflict.

The user reconnected Expo. Retrying the exact Synth build lookup once still returned “Experience ... does not exist.” No build was triggered, and no further lookup retry was made. Continue only after the user provides an EAS project ID or explicitly approves creating a separate Synth project.

## Development build preparation

The user provided the EAS project ID directly. Expo's build API accepted that ID and returned no previous build records, so the existing project is reachable through the reconnected Expo integration.

The app is now linked to the supplied project. First-build identifiers are set to `org.stompflow.synth` for both iOS and Android, based on the StompFlow organization namespace. Added the SDK-compatible `expo-dev-client` package and a `development` profile:

```json
{
  "development": {
    "developmentClient": true,
    "distribution": "internal",
    "android": { "buildType": "apk" }
  }
}
```

The Expo workflow restarted cleanly. Workspace typecheck passed, all 20 MIDI/audio/LOOPZ tests passed, and iOS and Android JavaScript exports passed.

## Build handoff

No native binary build has started. The workspace's `main` branch is nine commits ahead of `origin/main`, and the new app/build configuration is still uncommitted. Expo's build connector builds from a GitHub ref, so using `main` now would build stale code. Ask before pushing the current workspace state to a new remote branch; it includes the nine existing commits plus these native-build changes.

The user approved pushing a dedicated build branch. The current workspace was pushed to `native-device-build-2026-12-13` on `Jonze420/TeensyApp`. Both iOS and Android build requests were then submitted to Expo, but the build API returned `No repository found for appId`. No binary jobs were created. The repository branch is ready; the remaining external setup is connecting `Jonze420/TeensyApp` to the StompFlow Synth Expo project, then retrying the builds.
