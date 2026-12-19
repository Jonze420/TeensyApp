# Developer Log — Studio Orientation and Theme Controls

**Date:** 2026-12-19  
**Project:** StompFlow Synth

## User-facing result

- Added app-wide `Neon Noir` / `Daylight` theme controls and persisted the selection.
- Added native `Auto` / `Portrait` / `Landscape` orientation controls and persisted the choice.
- Kept all six existing workspaces accessible from the permanent header Options menu; no bottom bar was added.
- Updated `.420` creation and project loading so supported theme metadata is preserved.

## Technical decisions

1. The app already declared `orientation: "default"` and used `useWindowDimensions()` in shared workspace components. Keep that behavior as the initial Auto setting instead of replacing it with a portrait-only config.
2. Use Expo's SDK-matched `expo-screen-orientation` module for user-selected native locks; do not simulate orientation with a rotated view that would misalign touch coordinates.
3. Use the existing `useColors()` semantic-token path for both palettes so the same theme reaches every tab, the permanent header, and error UI.
4. Store the app preference independently from synth parameters and project snapshots, but serialize it into `.420` `uiConfig.theme` to maintain project portability.
5. Keep browser orientation viewport-driven. The orientation lock buttons are disabled on web and the menu explains why.
6. Load the native orientation module only when a native orientation action runs. This keeps web startup safe and allows the UI to show a recoverable error if the installed development binary lacks the module.

## Code snippets

Persistent orientation selection:

```ts
if (mode === 'auto') {
  await ScreenOrientation.unlockAsync();
} else {
  await ScreenOrientation.lockAsync(
    mode === 'portrait'
      ? ScreenOrientation.OrientationLock.PORTRAIT_UP
      : ScreenOrientation.OrientationLock.LANDSCAPE,
  );
}
```

Project export carries the selected display theme:

```ts
uiConfig: {
  theme,
  scanlines: true,
  highGlow: true,
  paneOrder: ['perf', 'synth', 'arp', 'seq', 'fx', 'bundle'],
  collapsedPanes: [],
}
```

## Dependency and license

- Added `expo-screen-orientation@~58.0.4`, selected by Expo SDK 58 package resolution.
- License: MIT.

## Checks

- `pnpm run typecheck` — passed.
- `pnpm --filter @workspace/stompflow-synth run test:studio` — 3 passed.
- `pnpm --filter @workspace/stompflow-synth run test:loopz` — 7 passed.
- `pnpm --filter @workspace/stompflow-synth run test:audio` — 8 passed.
- `pnpm --filter @workspace/stompflow-synth run test:midi` — 5 passed.
- Expo web preview restarted; the app rendered at 402 × 874 and 874 × 402 with no browser errors.

## Native verification limit

The Replit Expo workflow verified the web rendering, not device-native orientation locking. The current development client may predate `expo-screen-orientation`; rebuild the native development client before testing the lock controls on iOS or Android. No native build or store submission was started.
