# StompFlow Studio Orientation and Scaling

**Date:** 2026-12-13  
**Scope:** Responsive layout and screen rotation across StompFlow Synth, including LOOPZ.

## Outcome

The app now allows portrait and landscape orientation instead of locking to portrait. iPad support is enabled, shared studio pages use the current screen dimensions, and LOOPZ reflows its ring and module drawer in landscape. The LOOPZ page can scroll when the shorter landscape viewport cannot show the whole workspace at once.

## Code changes

- Expo app configuration now uses the default orientation policy and enables iOS tablet layouts.
- `StudioScreen` uses responsive gutters, a centered maximum content width, landscape-aware spacing, and scaled heading sizes. The fixed master transport remains outside the page scroll area.
- `RackWorkspace` enables its half-width panel controls at a smaller breakpoint for landscape phones.
- The detachable piano roll clamps its position when the viewport changes, keeping it visible after rotation.
- LOOPZ sizes the ring from the available short dimension, places the ring and drawer side by side in landscape, and keeps the full page vertically scrollable.
- The LOOPZ drawer uses more of the available short height when expanded.

## Decisions

- Use Expo's normal orientation behavior rather than adding a custom orientation lock or a second rotation system. This permits the operating system and device settings to control rotation.
- Use `useWindowDimensions()` to respond to size changes at runtime rather than storing device orientation as app state.
- Keep rack panel sizing user-controlled; rotation only makes those controls available on wider landscape phones.
- Keep LOOPZ's full control surface accessible through page scrolling on short screens instead of shrinking its controls until they are hard to use.

## Verification

- `pnpm run typecheck` passed.
- Expo JavaScript exports passed for iOS and Android.
- Preview captures were checked at 402×874 portrait, 844×390 landscape, and 1024×768 tablet landscape. The global toolbar fits in landscape; LOOPZ reflows the ring and drawer horizontally and scrolls vertically for the remaining controls.
- Physical device rotation was not tested. A native build must include the updated app configuration, and device rotation lock must be off.

## Remaining validation

The project queue includes hardware checks for native iOS/Android, Teensy MIDI, and USB audio interfaces. Those checks require physical devices and interfaces; browser previews and JavaScript exports cannot verify them.

## Code-only queue checks

At the user's direction, ran the available automated checks without claiming physical hardware coverage:

- MIDI protocol suite: 5 tests passed, covering BLE-MIDI encoding, decoding, validation, running status, and controller mapping.
- Audio suite: 8 tests passed, covering DSP signal order, live-input bus routing, opt-in monitoring, effect behavior, and project serialization.
- LOOPZ suite: 7 tests passed, covering portable WAV audio, timing, layer processing, and legacy preset conversion.
- Full workspace typecheck and Expo JavaScript exports for iOS and Android passed.
- Expo resolved `orientation: "default"` and `ios.supportsTablet: true`; the BLE-MIDI and native-audio packages are installed.

These checks establish code and bundle readiness only. They do not verify a physical phone, Teensy adapter, USB audio interface, native permissions, or device latency.
