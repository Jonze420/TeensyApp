# Compact Header Controls and Navigation

**Date:** 2026-12-13  
**Scope:** Remove the redundant bottom navigation and add compact shared Input, Output, Save, and Load menus.

## Outcome

The bottom tab bar is removed. The persistent master transport remains at the top, with a compact dropdown row attached beneath it on every studio page. The existing Options quick-navigation menu now provides workspace navigation.

## Code changes

- Replaced the tab navigator with a headerless stack navigator so Synth, Sequence, LOOPZ, Effects, Library, and Projects no longer reserve bottom-bar space.
- Added the shared Input, Output, Save, and Load menus below the master transport.
- Input controls include live audio enable/disable, available audio inputs, input bus modes, USB MIDI inputs, and BLE-MIDI connections.
- Output controls include master volume, USB MIDI output selection, and BLE-MIDI connections. Audio playback follows the device's system speaker/headphone route.
- Save controls create an on-device snapshot or open Projects for portable `.420` export.
- Load controls load named on-device snapshots with a replacement confirmation or open Projects for `.420` import.
- Added outside-tap dismissal, expanded/selected accessibility states, concise labels for narrow phones, and test IDs for menu actions.
- Reduced old bottom-tab padding and applied safe-area spacing at the screen bottom.

## Decisions

- Preserve Options quick navigation after removing tabs, so all workspaces remain reachable without a bottom bar.
- Keep native audio output routing under the phone or tablet's system controls. The installed audio runtime exposes audio-input selection and master gain, but does not expose an app-level method to route playback to a chosen output device.
- Keep `.420` import/export in the existing Projects flow so the established replacement confirmations and LOOPZ audio packaging remain unchanged.

## Verification

- Full workspace typecheck passed.
- MIDI, audio, and LOOPZ test suites passed: 20 tests total.
- Expo JavaScript exports passed for iOS and Android.
- Preview screens were checked at 320×740, 402×874, 844×390, and 1024×768. The bottom navigation is absent, and the header controls fit at the narrow phone width.
- Dropdown selection actions are implemented and have test IDs. Preview screenshots are static, so opening and keyboard-operating each menu was not manually exercised.
