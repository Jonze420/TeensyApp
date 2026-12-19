# Studio Orientation and Theme Controls

**Date:** 2026-12-19  
**App:** StompFlow Synth  
**Scope:** Carry the canvas orientation/theme controls into the Expo app without replacing its existing workspaces.

## Decisions

- Kept the six existing Expo routes—Synth, Sequence, Effects, LOOPZ, Library, and Projects—and their permanent header quick-navigation menu. Did not add the redundant bottom navigation bar.
- Added persistent `Neon Noir` and `Daylight` appearance preferences. Both palettes are defined in `constants/colors.ts`; Daylight follows the source mockup palette and keeps the pink/mint StompFlow accents.
- Stored the app-wide appearance choice separately from local synth state and included the selected theme in `.420` UI metadata so project exports/imports preserve it.
- Kept the app's existing `orientation: "default"` configuration. Added native `Auto`, `Portrait`, and `Landscape` controls with a persisted preference. Web continues to follow viewport/device rotation rather than attempting a browser orientation lock.
- Loaded `expo-screen-orientation` dynamically and handled unsupported-device errors so a missing native module cannot prevent the web preview from starting.
- Added `expo-screen-orientation@~58.0.4`; its published package license is MIT.

## Implementation snippet

```ts
const ScreenOrientation = await import('expo-screen-orientation');
await ScreenOrientation.lockAsync(
  mode === 'portrait'
    ? ScreenOrientation.OrientationLock.PORTRAIT_UP
    : ScreenOrientation.OrientationLock.LANDSCAPE,
);
```

Appearance is persisted under a separate AsyncStorage key, while `.420` exports write the active `uiConfig.theme` value. Existing project files without a valid theme retain the current appearance.

## Verification

- `pnpm run typecheck` passed.
- Studio appearance tests passed for theme validation, new Daylight exports, and the existing Neon Noir default.
- LOOPZ, audio, and MIDI test suites passed earlier in this change batch.
- Expo web preview restarted and rendered the Synth screen in portrait and landscape viewport sizes without browser errors.
- Native screen-lock behavior was not tested on a physical device. The current development client may need rebuilding to include the newly added native orientation module.
