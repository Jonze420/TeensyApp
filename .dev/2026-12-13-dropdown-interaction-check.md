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

The user approved pushing a dedicated build branch. The current workspace was pushed to `native-device-build-2026-12-13` on `Jonze420/TeensyApp`. Initial build requests through the previous Expo project route returned `No repository found for appId`, so no jobs were created.

## Correct Expo project and build queue

The user specified the personal Expo project URL:

```text
https://expo.dev/accounts/jonze420/projects/stompflow-synth
```

Expo's build lookup accepted `@jonze420/stompflow-synth`. The build records resolve to the same EAS project UUID already configured in `extra.eas.projectId`, confirming that this is the same project identity under the intended account, not a replacement project. The build actor is `jonze420`.

Both development builds were then queued from `native-device-build-2026-12-13`:

- Android: `26ae2f4d-5d31-45fa-ac80-16bd69ef30da` (ERRORED during dependency installation).
- iOS: `5a108dec-a9b9-487f-89e6-976c43a8c71a` (ERRORED during dependency installation).

The Expo owner in `app.json` is now set to `jonze420` to match the project URL. The builds already in progress use the same EAS UUID and remain attached to this project.

Both platform logs showed that Expo Build's default pnpm 8.7.5 rejected the workspace's lockfile version 9.0. The root manifest pins pnpm 10.26.1. To make the EAS build use the matching package manager, the development profile now sets:

```json
{
  "pnpm": "10.26.1"
}
```

This follows Expo's `eas.json` build-profile setting. The updated config must be pushed before retrying either platform.

## Corrected native build attempts

Updated `app.json` and `eas.json` were committed and pushed to the same build branch. JSON parsing and the workspace typecheck passed. Both native builds were retried against the user's `@jonze420/stompflow-synth` project using the updated commit:

- Android: `92b00e53-a6aa-4922-b289-dbc78a14a0f2` (IN_PROGRESS at the first status check).
- iOS: `f5a40512-e92f-4f80-bee6-3af9cddb5a91` (IN_QUEUE at the first status check).

## EAS environment repair

The Android build passed dependency installation with pnpm 10.26.1, then failed because the selected image provided Java 11 while the generated Gradle 9.4.1 wrapper requires Java 17+. The EAS SDK 58 image alias supplies Java 17 and Node 22.23.2. The user's next log also showed the missing `cli.appVersionSource`, iOS encryption declaration, and Apple signing credentials.

The development profile now uses Node 22.23.2, the `sdk-58` Android image, and `cli.appVersionSource: "local"` (the app already owns its version values locally). The app uses only operating-system networking encryption and has no custom encryption code, so `ios.infoPlist.ITSAppUsesNonExemptEncryption` is set to `false`. iOS internal distribution still requires Apple Developer signing credentials and a registered physical device; the non-interactive builder cannot create them without the account flow. Expo config validation and the workspace typecheck both pass.

The updated configuration is pushed to `native-device-build-2026-12-13`. A new Android development build was submitted with that commit and is currently queued: `6ef60767-d1fe-4b8f-af29-035359eed2fb`. iOS is not being retried until the project has suitable Apple signing credentials and the test device is registered.

The Android development build finished successfully and produced an installable APK. The user confirmed native builds should continue using the StompFlow Synth Expo project, not a separate LOOPZ project. The current workspace does not contain `artifacts/stompflow-loopz-expo`.

## Expo skill pack and StompFlow.org target

The user asked to add the Expo skill pack and use it to connect to StompFlow.org. The skills CLI installs under `.agents/skills`, which conflicts with the project's `.skills/` preference. To preserve that location, the complete 25-skill package was installed in a temporary directory and copied into `.skills/`:

```bash
npx skills add expo/skills --all --agent replit --copy --yes
```

The Expo integration is currently available. A read-only lookup for `@stompflow.org/stompflow-synth` returned “Experience with name ... does not exist.” The currently linked app remains `@jonze420/stompflow-synth`; no ownership or EAS project changes were made. Before changing the link, obtain the exact Expo project page for the StompFlow.org target.

## Multi-platform build organization

The Expo app remains one shared Router source tree. Platform notes and the common revision source are under `artifacts/stompflow-synth/platforms/`; repeatable iOS, Android, and static web exports write to excluded `builds/stompflow-synth/{ios,android,pwa}/`.

The upload filters preserve the root pnpm manifests, lockfile, required workspace packages, Expo app configuration, runtime source, app icon, and the four Inter weights used by the UI. EAS archives exclude node_modules, local caches, references, logs, skills, guides, generated output, tests, and app-only developer/server scripts. Replit deployment keeps its app build script and server. The unused `assets/images/icon-generated.png` stays in the workspace but is excluded from build archives.

The initial Expo export included 18 Inter font files because the package root re-exported every face. Direct font-file requests now bundle only the four used weights:

```ts
const studioFonts = {
  Inter_400Regular: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),
  Inter_500Medium: require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'),
  Inter_600SemiBold: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'),
  Inter_700Bold: require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf'),
};
```

The build flow uses one shared release increment and then exports every target from the same source state:

```sh
pnpm --filter @workspace/stompflow-synth run version:next
pnpm --filter @workspace/stompflow-synth run export:platforms
```

Current coordinated label is `1.0.0(rev2)`. The next label was verified in a temporary copy; the working app was not advanced. Local export sizes after font trimming: iOS 10.36 MB, Android 11.37 MB, and static web 9.32 MB. These are Expo bundles, not signed native packages. The web output is not yet an installable/offline PWA.

All three outputs were packaged into `builds/stompflow-synth/stompflow-synth-exports-1.0.0-rev2.zip` (14.26 MB). No secret values are logged or bundled. The secure-storage example and detailed include/exclude chart are in `.dev/2026-12-13-build-upload-chart.md`; the dated developer record is in `.log/2026-12-13-build-input-organization.md`.
